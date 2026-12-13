<?php

namespace App\Tests\Home;

use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/** Server-driven homepage: block list and the data endpoints it points to. */
final class HomeApiTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
    }

    private function getJson(string $url): array
    {
        $this->client->request('GET', $url);
        self::assertResponseIsSuccessful();

        return json_decode($this->client->getResponse()->getContent(), true);
    }

    public function testHomeListsActiveBlocksInOrderWithSourceUrls(): void
    {
        $blocks = $this->getJson('/api/home');

        self::assertSame(['banner', 'bestsellers', 'deals'], array_column($blocks, 'type'));
        foreach ($blocks as $block) {
            self::assertSame(['id', 'type', 'title', 'source_url'], array_keys($block));
            self::assertStringStartsWith('/api/blocks/', $block['source_url']);
        }
    }

    public function testInactiveBlocksAndOrderChangesComeFromTheDatabase(): void
    {
        $db = static::getContainer()->get(Connection::class);
        $original = $db->fetchAllAssociative('SELECT id, position, active FROM home_blocks');

        try {
            // Hide "bestsellers" and move "deals" to the top — no frontend change involved.
            $db->executeStatement("UPDATE home_blocks SET active = false WHERE type = 'bestsellers'");
            $db->executeStatement("UPDATE home_blocks SET position = -1 WHERE type = 'deals'");

            self::assertSame(['deals', 'banner'], array_column($this->getJson('/api/home'), 'type'));
        } finally {
            foreach ($original as $row) {
                $db->executeStatement(
                    'UPDATE home_blocks SET position = ?, active = ? WHERE id = ?',
                    [$row['position'], $row['active'], $row['id']],
                    [\Doctrine\DBAL\ParameterType::INTEGER, \Doctrine\DBAL\ParameterType::BOOLEAN, \Doctrine\DBAL\ParameterType::INTEGER],
                );
            }
        }
    }

    public function testEverySourceUrlReturnsItems(): void
    {
        foreach ($this->getJson('/api/home') as $block) {
            $data = $this->getJson($block['source_url']);
            self::assertNotEmpty($data['items'], $block['source_url'].' returned no items');
            self::assertArrayHasKey('more_url', $data);
        }
    }

    public function testBannersHaveCallToAction(): void
    {
        foreach ($this->getJson('/api/blocks/banners')['items'] as $banner) {
            self::assertNotSame('', $banner['title']);
            self::assertStringStartsWith('/', $banner['cta_url']);
        }
    }

    public function testProductBlocksOnlyContainInStockProducts(): void
    {
        foreach (['/api/blocks/bestsellers', '/api/blocks/deals'] as $url) {
            $items = $this->getJson($url)['items'];
            self::assertLessThanOrEqual(12, count($items));
            foreach ($items as $item) {
                self::assertNotNull($item['min_price_cents'], "$url contains an out-of-stock product");
            }
        }
    }

    public function testDealsAreSortedByDiscount(): void
    {
        $discounts = array_map(
            fn (array $i) => 1 - $i['min_price_cents'] / $i['msrp_cents'],
            $this->getJson('/api/blocks/deals')['items'],
        );
        $sorted = $discounts;
        rsort($sorted);

        self::assertSame($sorted, $discounts);
        self::assertGreaterThan(0, end($discounts));
    }

    public function testBestsellersPreferProductsSoldInPaidOrders(): void
    {
        // Keep one kernel (and so one DB connection) for all requests, so the API sees our
        // uncommitted rows and the rollback below undoes them.
        $this->client->disableReboot();
        $db = static::getContainer()->get(Connection::class);
        // Make the currently LAST bestseller the top seller by recording a paid order for it.
        $last = end($this->getJson('/api/blocks/bestsellers')['items']);
        $offerId = (int) $db->fetchOne('SELECT id FROM offers WHERE product_id = ? ORDER BY id LIMIT 1', [$last['id']]);

        $db->beginTransaction();
        try {
            $userId = (int) $db->fetchOne(
                "INSERT INTO users (email, password_hash, created_at) VALUES ('bestseller-test@example.com', 'x', now()) RETURNING id"
            );
            $orderId = (int) $db->fetchOne(
                "INSERT INTO orders (user_id, status, total_cents, created_at, paid_at) VALUES (?, 'paid', 100, now(), now()) RETURNING id",
                [$userId],
            );
            $db->executeStatement(
                'INSERT INTO order_items (order_id, offer_id, unit_price_cents, quantity) VALUES (?, ?, 100, 50)',
                [$orderId, $offerId],
            );

            // Same connection (disableReboot), so the request sees the uncommitted rows.
            self::assertSame($last['id'], $this->getJson('/api/blocks/bestsellers')['items'][0]['id']);
        } finally {
            $db->rollBack();
        }
    }
}
