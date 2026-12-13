<?php

namespace App\Service;

use App\Dto\CreateOrderRequest;
use App\Exception\ApiException;
use App\Repository\ProductSearchRepository;
use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Checkout: reserve keys -> simulated payment -> deliver keys.
 *
 * Plain SQL (DBAL) because the locking is the point and should be visible:
 * - create(): one transaction; prices from the DB; keys picked with FOR UPDATE SKIP LOCKED, so concurrent
 *   checkouts never wait for each other and never get the same key; all-or-nothing (409 rolls everything back).
 * - pay(): locks the order row (FOR UPDATE), so two simultaneous pays run one after the other; the second sees
 *   "paid" and gets the same keys back — keys are never delivered twice.
 * - Expiry is lazy: a reservation is "expired" when reserved_until < now(). Nothing runs on a timer; other
 *   checkouts may take such keys (SELLABLE_KEY), and pay() refuses an order whose keys are no longer held.
 */
final class OrderService
{
    public const RESERVATION_MINUTES = 15;
    public const CARD_SUCCESS = '4242424242424242';
    public const CARD_DECLINED = '4000000000000002';

    public function __construct(private readonly Connection $db)
    {
    }

    /** @return array<string, mixed> the new pending order (see view()) */
    public function create(int $userId, CreateOrderRequest $request): array
    {
        $quantities = $request->quantitiesByOffer();
        foreach ($quantities as $offerId => $qty) {
            if ($qty > CreateOrderRequest::MAX_QUANTITY) {
                throw new ApiException(422, 'unprocessable_entity', sprintf('At most %d keys per offer.', CreateOrderRequest::MAX_QUANTITY), ['offer_id' => $offerId]);
            }
        }

        $orderId = $this->db->transactional(function (Connection $db) use ($userId, $quantities): int {
            // Server-side prices only.
            $prices = $db->fetchAllKeyValue(
                'SELECT id, price_cents FROM offers WHERE id IN (:ids)',
                ['ids' => array_keys($quantities)],
                ['ids' => ArrayParameterType::INTEGER],
            );
            foreach (array_keys($quantities) as $offerId) {
                if (!isset($prices[$offerId])) {
                    throw new ApiException(422, 'unknown_offer', "Offer $offerId does not exist.", ['offer_id' => $offerId]);
                }
            }

            $total = 0;
            foreach ($quantities as $offerId => $qty) {
                $total += (int) $prices[$offerId] * $qty;
            }

            $orderId = (int) $db->fetchOne(
                "INSERT INTO orders (user_id, status, total_cents, created_at) VALUES (:user, 'pending', :total, now()) RETURNING id",
                ['user' => $userId, 'total' => $total],
            );

            foreach ($quantities as $offerId => $qty) {
                // Lock up to $qty sellable keys of this offer. Keys locked by another checkout right now are
                // skipped instead of waited for, so two buyers never block each other or get the same key.
                $keyIds = $db->fetchFirstColumn(
                    'SELECT k.id FROM product_keys k
                     WHERE k.offer_id = :offer AND '.ProductSearchRepository::SELLABLE_KEY.'
                     ORDER BY k.id
                     LIMIT :qty
                     FOR UPDATE SKIP LOCKED',
                    ['offer' => $offerId, 'qty' => $qty],
                );
                if (count($keyIds) < $qty) {
                    // Exception -> transactional() rolls back the order and every key reserved so far.
                    throw new ApiException(
                        Response::HTTP_CONFLICT,
                        'out_of_stock',
                        sprintf('Only %d key(s) left for this offer.', count($keyIds)),
                        ['offer_id' => $offerId, 'available' => count($keyIds)],
                    );
                }

                $itemId = (int) $db->fetchOne(
                    'INSERT INTO order_items (order_id, offer_id, unit_price_cents, quantity) VALUES (:order, :offer, :price, :qty) RETURNING id',
                    ['order' => $orderId, 'offer' => $offerId, 'price' => $prices[$offerId], 'qty' => $qty],
                );
                $db->executeStatement(
                    "UPDATE product_keys
                     SET status = 'reserved', reserved_until = now() + make_interval(mins => :minutes), order_item_id = :item
                     WHERE id IN (:ids)",
                    ['minutes' => self::RESERVATION_MINUTES, 'item' => $itemId, 'ids' => $keyIds],
                    ['ids' => ArrayParameterType::INTEGER],
                );
            }

            return $orderId;
        });

        return $this->view($orderId, $userId);
    }

    /**
     * Simulated payment. 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 is declined (402), other numbers 422.
     *
     * @return array<string, mixed> the paid order with its keys
     */
    public function pay(int $orderId, int $userId, string $cardDigits): array
    {
        $outcome = $this->db->transactional(function (Connection $db) use ($orderId, $userId, $cardDigits): string {
            // Row lock: a concurrent pay() for the same order waits here until we commit.
            $order = $db->fetchAssociative('SELECT id, user_id, status FROM orders WHERE id = :id FOR UPDATE', ['id' => $orderId]);
            $this->assertOwner($order, $userId);

            if ($order['status'] === 'paid') {
                return 'already_paid'; // idempotent: same keys, nothing changes
            }
            if ($order['status'] !== 'pending') {
                throw new ApiException(409, 'order_closed', "This order is {$order['status']} and cannot be paid.", ['status' => $order['status']]);
            }

            // Lock the keys this order still validly holds (FOR UPDATE: a checkout cannot take them meanwhile).
            $held = $db->fetchFirstColumn(
                "SELECT k.id FROM product_keys k JOIN order_items oi ON oi.id = k.order_item_id
                 WHERE oi.order_id = :id AND k.status = 'reserved' AND k.reserved_until > now()
                 FOR UPDATE OF k",
                ['id' => $orderId],
            );
            $needed = (int) $db->fetchOne('SELECT sum(quantity) FROM order_items WHERE order_id = :id', ['id' => $orderId]);

            if (count($held) < $needed) {
                // Reservation ran out (some keys may already belong to someone else): close the order.
                $this->close($db, $orderId, 'expired');

                return 'expired';
            }

            if ($cardDigits === self::CARD_DECLINED) {
                $this->close($db, $orderId, 'failed');

                return 'declined';
            }
            if ($cardDigits !== self::CARD_SUCCESS) {
                // Rolls back nothing (nothing changed yet); the order stays pending.
                throw new ApiException(422, 'card_not_supported', 'Demo: use 4242 4242 4242 4242 (success) or 4000 0000 0000 0002 (declined).');
            }

            $db->executeStatement(
                "UPDATE product_keys SET status = 'sold', reserved_until = NULL WHERE id IN (:ids)",
                ['ids' => $held],
                ['ids' => ArrayParameterType::INTEGER],
            );
            $db->executeStatement("UPDATE orders SET status = 'paid', paid_at = now() WHERE id = :id", ['id' => $orderId]);

            return 'paid';
        });

        // State changes above are committed; now report the outcome.
        return match ($outcome) {
            'expired' => throw new ApiException(409, 'reservation_expired', 'The 15-minute reservation expired. Please check out again.', ['status' => 'expired']),
            'declined' => throw new ApiException(402, 'payment_declined', 'The card was declined. Your keys were released.', ['status' => 'failed', 'card_last4' => substr($cardDigits, -4)]),
            'paid' => $this->view($orderId, $userId) + ['card_last4' => substr($cardDigits, -4)],
            default => $this->view($orderId, $userId), // already paid earlier: same order, same keys
        };
    }

    /** @return list<array<string, mixed>> the user's orders, newest first */
    public function list(int $userId): array
    {
        $rows = $this->db->fetchAllAssociative(
            'SELECT o.id, '.$this->statusSql().' AS status, o.total_cents, o.created_at, o.paid_at,
                    COALESCE(sum(oi.quantity), 0) AS key_count,
                    min(p.title) AS first_title, count(oi.id) AS line_count
             FROM orders o
             LEFT JOIN order_items oi ON oi.order_id = o.id
             LEFT JOIN offers f ON f.id = oi.offer_id
             LEFT JOIN products p ON p.id = f.product_id
             WHERE o.user_id = :user
             GROUP BY o.id
             ORDER BY o.created_at DESC, o.id DESC',
            ['user' => $userId],
        );

        return array_map(fn (array $r) => [
            'id' => (int) $r['id'],
            'status' => $r['status'],
            'total_cents' => (int) $r['total_cents'],
            'created_at' => $this->iso($r['created_at']),
            'paid_at' => $this->iso($r['paid_at']),
            'key_count' => (int) $r['key_count'],
            'line_count' => (int) $r['line_count'],
            'first_title' => $r['first_title'],
        ], $rows);
    }

    /**
     * One order with its lines. Key codes are included only once the order is paid.
     *
     * @return array<string, mixed>
     */
    public function view(int $orderId, int $userId): array
    {
        $order = $this->db->fetchAssociative(
            'SELECT o.id, o.user_id, '.$this->statusSql().' AS status, o.total_cents, o.created_at, o.paid_at,
                    o.created_at + make_interval(mins => :minutes) AS expires_at,
                    GREATEST(0, EXTRACT(EPOCH FROM o.created_at + make_interval(mins => :minutes) - now()))::int AS expires_in_seconds
             FROM orders o WHERE o.id = :id',
            ['id' => $orderId, 'minutes' => self::RESERVATION_MINUTES],
        );
        $this->assertOwner($order, $userId);

        $items = $this->db->fetchAllAssociative(
            'SELECT oi.id, oi.offer_id, oi.unit_price_cents, oi.quantity,
                    p.slug, p.title, p.image_url, p.platform, p.region, s.name AS seller_name
             FROM order_items oi
             JOIN offers f ON f.id = oi.offer_id
             JOIN products p ON p.id = f.product_id
             JOIN sellers s ON s.id = f.seller_id
             WHERE oi.order_id = :id
             ORDER BY oi.id',
            ['id' => $orderId],
        );

        $keys = [];
        if ($order['status'] === 'paid') {
            foreach ($this->db->fetchAllAssociative(
                "SELECT k.order_item_id, k.code FROM product_keys k JOIN order_items oi ON oi.id = k.order_item_id
                 WHERE oi.order_id = :id AND k.status = 'sold' ORDER BY k.id",
                ['id' => $orderId],
            ) as $k) {
                $keys[$k['order_item_id']][] = $k['code'];
            }
        }

        $pending = $order['status'] === 'pending';

        return [
            'id' => (int) $order['id'],
            'status' => $order['status'],
            'total_cents' => (int) $order['total_cents'],
            'created_at' => $this->iso($order['created_at']),
            'paid_at' => $this->iso($order['paid_at']),
            'expires_at' => $pending ? $this->iso($order['expires_at']) : null,
            'expires_in_seconds' => $pending ? (int) $order['expires_in_seconds'] : null,
            'items' => array_map(fn (array $i) => [
                'offer_id' => (int) $i['offer_id'],
                'slug' => $i['slug'],
                'title' => $i['title'],
                'image_url' => $i['image_url'],
                'platform' => $i['platform'],
                'region' => $i['region'],
                'seller_name' => $i['seller_name'],
                'unit_price_cents' => (int) $i['unit_price_cents'],
                'quantity' => (int) $i['quantity'],
                'keys' => $keys[$i['id']] ?? [],
            ], $items),
        ];
    }

    /** 404 for a missing order, 403 for someone else's. @param array<string, mixed>|false $order */
    private function assertOwner(array|false $order, int $userId): void
    {
        if ($order === false) {
            throw new NotFoundHttpException('Order not found.');
        }
        if ((int) $order['user_id'] !== $userId) {
            throw new AccessDeniedHttpException('This order belongs to another account.');
        }
    }

    /** Mark the order failed/expired and give back the keys it still holds. */
    private function close(Connection $db, int $orderId, string $status): void
    {
        $db->executeStatement(
            "UPDATE product_keys k SET status = 'available', reserved_until = NULL, order_item_id = NULL
             FROM order_items oi
             WHERE oi.id = k.order_item_id AND oi.order_id = :id AND k.status = 'reserved'",
            ['id' => $orderId],
        );
        $db->executeStatement('UPDATE orders SET status = :status WHERE id = :id', ['status' => $status, 'id' => $orderId]);
    }

    /** A pending order past its 15 minutes is reported as "expired" without anything having to update it. */
    private function statusSql(): string
    {
        return "CASE WHEN o.status = 'pending' AND o.created_at + make_interval(mins => ".self::RESERVATION_MINUTES.") <= now()
                     THEN 'expired' ELSE o.status END";
    }

    private function iso(?string $timestamp): ?string
    {
        return $timestamp === null ? null : (new \DateTimeImmutable($timestamp))->format(\DATE_ATOM);
    }
}
