<?php

namespace App\Tests\Checkout;

use App\Repository\ProductSearchRepository;
use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\DriverManager;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * Checkout against the seeded Neon "test" branch: reservation, payment, delivery, ownership, expiry, locking.
 * Every test uses fresh "ordertest-*" users; tearDown puts all touched keys back and deletes the orders.
 */
final class OrderFlowTest extends WebTestCase
{
    private const CARD_OK = '4242 4242 4242 4242';
    private const CARD_DECLINED = '4000 0000 0000 0002';

    private KernelBrowser $client;
    private Connection $db;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $this->db = static::getContainer()->get(Connection::class);
    }

    protected function tearDown(): void
    {
        $orders = "SELECT o.id FROM orders o JOIN users u ON u.id = o.user_id WHERE u.email LIKE 'ordertest-%'";
        $this->db->executeStatement(
            "UPDATE product_keys SET status = 'available', reserved_until = NULL, order_item_id = NULL
             WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id IN ($orders))"
        );
        $this->db->executeStatement("DELETE FROM order_items WHERE order_id IN ($orders)");
        $this->db->executeStatement("DELETE FROM orders WHERE id IN ($orders)");
        $this->db->executeStatement("DELETE FROM users WHERE email LIKE 'ordertest-%'");
        parent::tearDown();
    }

    // ---- helpers ---------------------------------------------------------------------------------

    /** Registers a fresh user and returns its JWT. */
    private function newUser(): string
    {
        [$status, $body] = $this->request('POST', '/api/auth/register', null, [
            'email' => 'ordertest-'.bin2hex(random_bytes(4)).'@example.com',
            'password' => 'secret123',
        ]);
        self::assertSame(201, $status);

        return $body['token'];
    }

    /** @return array{0: int, 1: array<mixed>} */
    private function request(string $method, string $path, ?string $token, ?array $body = null): array
    {
        $server = ['CONTENT_TYPE' => 'application/json'];
        if ($token !== null) {
            $server['HTTP_AUTHORIZATION'] = 'Bearer '.$token;
        }
        $this->client->request($method, $path, server: $server, content: $body === null ? null : json_encode($body));
        $response = $this->client->getResponse();

        return [$response->getStatusCode(), json_decode($response->getContent(), true) ?? []];
    }

    /** @return array{0: int, 1: array<mixed>} */
    private function order(string $token, int $offerId, int $qty, array $extra = []): array
    {
        return $this->request('POST', '/api/orders', $token, ['items' => [['offer_id' => $offerId, 'quantity' => $qty] + $extra]]);
    }

    /** @return array{0: int, 1: array<mixed>} */
    private function pay(string $token, int $orderId, string $card = self::CARD_OK): array
    {
        return $this->request('POST', "/api/orders/$orderId/pay", $token, ['card_number' => $card]);
    }

    /** An offer with at least $min sellable keys: [offer_id, price_cents, sellable count]. */
    private function offerWithStock(int $min): array
    {
        $row = $this->db->fetchAssociative(
            'SELECT o.id, o.price_cents, count(*) AS stock FROM offers o JOIN product_keys k ON k.offer_id = o.id
             WHERE '.ProductSearchRepository::SELLABLE_KEY.' GROUP BY o.id HAVING count(*) >= ? ORDER BY o.id LIMIT 1',
            [$min],
        );
        self::assertNotFalse($row, "no offer with $min keys in the test DB");

        return [(int) $row['id'], (int) $row['price_cents'], (int) $row['stock']];
    }

    /** @return array<string, int> status => count, for one order's keys */
    private function keyStatuses(int $orderId): array
    {
        return $this->db->fetchAllKeyValue(
            'SELECT k.status, count(*) FROM product_keys k JOIN order_items oi ON oi.id = k.order_item_id
             WHERE oi.order_id = ? GROUP BY k.status',
            [$orderId],
        );
    }

    // ---- tests -----------------------------------------------------------------------------------

    public function testCheckoutReservesKeysAtServerPrices(): void
    {
        $token = $this->newUser();
        [$offerId, $price] = $this->offerWithStock(2);

        // The client tries to set its own price: ignored.
        [$status, $order] = $this->order($token, $offerId, 2, ['price_cents' => 1, 'unit_price_cents' => 1]);

        self::assertSame(201, $status);
        self::assertSame('pending', $order['status']);
        self::assertSame(2 * $price, $order['total_cents']);
        self::assertSame($price, $order['items'][0]['unit_price_cents']);
        self::assertSame([], $order['items'][0]['keys'], 'no codes before payment');
        self::assertEqualsWithDelta(15 * 60, $order['expires_in_seconds'], 30);
        self::assertSame(['reserved' => 2], $this->keyStatuses($order['id']));
    }

    public function testOrderingMoreThanTheStockIs409AndChangesNothing(): void
    {
        $token = $this->newUser();
        [$offerId, , $stock] = $this->offerWithStock(1);
        if ($stock >= 10) {
            self::markTestSkipped('needs an offer with fewer than 10 keys');
        }
        $ordersBefore = (int) $this->db->fetchOne('SELECT count(*) FROM orders');

        [$status, $body] = $this->order($token, $offerId, $stock + 1);

        self::assertSame(409, $status);
        self::assertSame('out_of_stock', $body['error']);
        self::assertSame($offerId, $body['offer_id']);
        self::assertSame($stock, $body['available']);
        self::assertSame($ordersBefore, (int) $this->db->fetchOne('SELECT count(*) FROM orders'), 'order rolled back');
    }

    public function testInvalidOrdersAre422(): void
    {
        $token = $this->newUser();
        [$offerId] = $this->offerWithStock(1);

        self::assertSame(422, $this->request('POST', '/api/orders', $token, ['items' => []])[0]);
        self::assertSame(422, $this->order($token, $offerId, 0)[0]);
        self::assertSame(422, $this->order($token, $offerId, 11)[0]);
        self::assertSame(422, $this->request('POST', '/api/orders', $token, ['items' => [['offer_id' => '1; DROP TABLE orders', 'quantity' => 1]]])[0]);
        [$status, $body] = $this->order($token, 999999, 1);
        self::assertSame(422, $status);
        self::assertSame('unknown_offer', $body['error']);
    }

    public function testSuccessfulPaymentDeliversKeysAndPayingAgainDeliversTheSameKeys(): void
    {
        $token = $this->newUser();
        [$offerId] = $this->offerWithStock(2);
        [, $order] = $this->order($token, $offerId, 2);

        [$status, $paid] = $this->pay($token, $order['id']);
        self::assertSame(200, $status);
        self::assertSame('paid', $paid['status']);
        self::assertSame('4242', $paid['card_last4']);
        $keys = $paid['items'][0]['keys'];
        self::assertCount(2, $keys);
        self::assertSame(['sold' => 2], $this->keyStatuses($order['id']));
        $soldBefore = (int) $this->db->fetchOne("SELECT count(*) FROM product_keys WHERE status = 'sold'");

        // Second pay (double click, retry): same keys, nothing new sold.
        [$status, $again] = $this->pay($token, $order['id']);
        self::assertSame(200, $status);
        self::assertSame($keys, $again['items'][0]['keys']);
        self::assertSame($soldBefore, (int) $this->db->fetchOne("SELECT count(*) FROM product_keys WHERE status = 'sold'"));

        // Order history shows it, with the keys on the detail endpoint.
        [, $list] = $this->request('GET', '/api/orders', $token);
        self::assertSame([$order['id']], array_column($list, 'id'));
        self::assertSame('paid', $list[0]['status']);
        self::assertSame($keys, $this->request('GET', '/api/orders/'.$order['id'], $token)[1]['items'][0]['keys']);
    }

    public function testDeclinedCardFailsTheOrderAndReleasesTheKeys(): void
    {
        $token = $this->newUser();
        [$offerId, , $stock] = $this->offerWithStock(2);
        [, $order] = $this->order($token, $offerId, 2);
        $keyIds = $this->db->fetchFirstColumn('SELECT k.id FROM product_keys k JOIN order_items oi ON oi.id = k.order_item_id WHERE oi.order_id = ?', [$order['id']]);

        [$status, $body] = $this->pay($token, $order['id'], self::CARD_DECLINED);

        self::assertSame(402, $status);
        self::assertSame('payment_declined', $body['error']);
        self::assertSame('failed', $this->request('GET', '/api/orders/'.$order['id'], $token)[1]['status']);
        self::assertSame(
            ['available'],
            array_values(array_unique($this->db->fetchFirstColumn('SELECT status FROM product_keys WHERE id IN (?)', [$keyIds], [ArrayParameterType::INTEGER]))),
            'keys are back in stock',
        );
        self::assertSame($stock, $this->offerWithStockCount($offerId));

        // A failed order cannot be paid afterwards.
        self::assertSame(409, $this->pay($token, $order['id'])[0]);
    }

    public function testUnknownCardIs422AndKeepsTheReservation(): void
    {
        $token = $this->newUser();
        [$offerId] = $this->offerWithStock(1);
        [, $order] = $this->order($token, $offerId, 1);

        [$status, $body] = $this->pay($token, $order['id'], '5555 5555 5555 4444');

        self::assertSame(422, $status);
        self::assertSame('card_not_supported', $body['error']);
        self::assertSame(['reserved' => 1], $this->keyStatuses($order['id']));
    }

    public function testOrdersRequireATokenAndBelongToTheirOwner(): void
    {
        $alice = $this->newUser();
        $bob = $this->newUser();
        [$offerId] = $this->offerWithStock(1);
        [, $order] = $this->order($alice, $offerId, 1);

        self::assertSame(401, $this->request('GET', '/api/orders', null)[0]);
        self::assertSame(401, $this->request('POST', '/api/orders', null, ['items' => [['offer_id' => $offerId, 'quantity' => 1]]])[0]);
        self::assertSame(401, $this->pay('', $order['id'])[0]);

        self::assertSame(403, $this->request('GET', '/api/orders/'.$order['id'], $bob)[0]);
        self::assertSame(403, $this->pay($bob, $order['id'])[0]);
        self::assertSame([], $this->request('GET', '/api/orders', $bob)[1]);
        self::assertSame(404, $this->request('GET', '/api/orders/99999999', $alice)[0]);
        self::assertSame(['reserved' => 1], $this->keyStatuses($order['id']), "Bob's attempt changed nothing");
    }

    public function testExpiredReservationCanBeTakenByAnotherOrderAndCannotBePaid(): void
    {
        $alice = $this->newUser();
        $bob = $this->newUser();
        [$offerId, , $stock] = $this->offerWithStock(1);
        if ($stock > 10) {
            self::markTestSkipped('needs an offer with at most 10 keys');
        }

        // Alice reserves every key; Bob gets nothing.
        [, $aliceOrder] = $this->order($alice, $offerId, $stock);
        self::assertSame(409, $this->order($bob, $offerId, 1)[0]);

        // 15 minutes pass (simulated): Alice's reservation and order are now expired.
        $this->db->executeStatement(
            "UPDATE product_keys SET reserved_until = now() - interval '1 minute'
             WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id = ?)", [$aliceOrder['id']]);
        $this->db->executeStatement("UPDATE orders SET created_at = now() - interval '16 minutes' WHERE id = ?", [$aliceOrder['id']]);
        self::assertSame('expired', $this->request('GET', '/api/orders/'.$aliceOrder['id'], $alice)[1]['status']);

        // Lazy release: Bob can now buy one of those keys, no cron involved.
        [$status, $bobOrder] = $this->order($bob, $offerId, 1);
        self::assertSame(201, $status);

        // Alice paying late: refused, and Bob's key stays Bob's.
        [$status, $body] = $this->pay($alice, $aliceOrder['id']);
        self::assertSame(409, $status);
        self::assertSame('reservation_expired', $body['error']);
        self::assertSame(['reserved' => 1], $this->keyStatuses($bobOrder['id']));
        self::assertSame(200, $this->pay($bob, $bobOrder['id'])[0]);
    }

    public function testSkipLockedNeverWaitsForOrSharesKeysLockedByAnotherCheckout(): void
    {
        $token = $this->newUser();
        [$offerId, , $stock] = $this->offerWithStock(3);
        $keyIds = $this->db->fetchFirstColumn(
            'SELECT k.id FROM product_keys k WHERE k.offer_id = ? AND '.ProductSearchRepository::SELLABLE_KEY.' ORDER BY k.id',
            [$offerId],
        );

        // A second connection = another checkout in progress, holding row locks on all keys but the last one.
        $other = DriverManager::getConnection($this->db->getParams());
        $other->beginTransaction();
        try {
            $locked = array_slice($keyIds, 0, $stock - 1);
            $other->executeQuery('SELECT id FROM product_keys WHERE id IN (?) FOR UPDATE', [$locked], [ArrayParameterType::INTEGER]);

            // Needs 2 keys but only 1 is unlocked: immediate 409 instead of waiting for the other transaction.
            $start = microtime(true);
            [$status, $body] = $this->order($token, $offerId, 2);
            self::assertSame(409, $status);
            self::assertSame(1, $body['available']);
            self::assertLessThan(10, microtime(true) - $start, 'did not block on the locked rows');

            // 1 key: gets exactly the unlocked one.
            [$status, $order] = $this->order($token, $offerId, 1);
            self::assertSame(201, $status);
            $mine = $this->db->fetchFirstColumn('SELECT k.id FROM product_keys k JOIN order_items oi ON oi.id = k.order_item_id WHERE oi.order_id = ?', [$order['id']]);
            self::assertSame([end($keyIds)], $mine);
        } finally {
            $other->rollBack();
            $other->close();
        }
    }

    private function offerWithStockCount(int $offerId): int
    {
        return (int) $this->db->fetchOne(
            'SELECT count(*) FROM product_keys k WHERE k.offer_id = ? AND '.ProductSearchRepository::SELLABLE_KEY,
            [$offerId],
        );
    }
}
