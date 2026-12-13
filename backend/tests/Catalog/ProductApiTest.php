<?php

namespace App\Tests\Catalog;

use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/** Catalog API against the seeded Neon "test" branch (see README "Tests"). */
final class ProductApiTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
    }

    private function getJson(string $url): array
    {
        $this->client->request('GET', $url);

        return json_decode($this->client->getResponse()->getContent(), true);
    }

    public function testListIsPaginated(): void
    {
        $page1 = $this->getJson('/api/products');
        self::assertResponseIsSuccessful();
        self::assertCount(24, $page1['items']);
        self::assertSame(1, $page1['page']);
        self::assertSame((int) ceil($page1['total'] / 24), $page1['pages']);

        $page2 = $this->getJson('/api/products?page=2');
        self::assertEmpty(array_intersect(array_column($page1['items'], 'id'), array_column($page2['items'], 'id')));
    }

    public function testFiltersByPlatformListAndType(): void
    {
        $data = $this->getJson('/api/products?platform=Steam,Nintendo&type=game');

        self::assertGreaterThan(0, $data['total']);
        foreach ($data['items'] as $item) {
            self::assertContains($item['platform'], ['Steam', 'Nintendo']);
            self::assertSame('game', $item['type']);
        }
    }

    public function testPriceRangeAndSortAscending(): void
    {
        $data = $this->getJson('/api/products?min_price=1000&max_price=3000&sort=price_asc');

        $prices = array_column($data['items'], 'min_price_cents');
        self::assertNotEmpty($prices);
        self::assertSame($prices, array_values(array_filter($prices, fn ($p) => $p >= 1000 && $p <= 3000)));
        $sorted = $prices;
        sort($sorted);
        self::assertSame($sorted, $prices);
    }

    public function testOutOfStockProductsAreListedLast(): void
    {
        // The seed has products whose offers are all out of stock; they land on the last page.
        $last = $this->getJson('/api/products?sort=price_asc&page=1')['pages'];
        $prices = array_column($this->getJson("/api/products?sort=price_asc&page=$last")['items'], 'min_price_cents');

        $firstNull = array_search(null, $prices, true);
        self::assertNotFalse($firstNull, 'expected out-of-stock products on the last page');
        self::assertSame([], array_filter(array_slice($prices, $firstNull), fn ($p) => $p !== null));
    }

    public function testInvalidQueryReturns422WithViolations(): void
    {
        $data = $this->getJson('/api/products?sort=cheapest&page=0');

        self::assertResponseStatusCodeSame(422);
        self::assertArrayHasKey('sort', $data['violations']);
        self::assertArrayHasKey('page', $data['violations']);
    }

    public function testFilterOptions(): void
    {
        $data = $this->getJson('/api/products/filters');

        self::assertContains('Steam', $data['platforms']);
        self::assertContains('gift_card', $data['types']);
        self::assertLessThan($data['price']['max'], $data['price']['min']);
    }

    public function testProductDetailHasOffersSortedByPrice(): void
    {
        $slug = $this->getJson('/api/products?sort=relevance')['items'][0]['slug'];
        $data = $this->getJson("/api/products/$slug");

        self::assertResponseIsSuccessful();
        self::assertSame($slug, $data['slug']);
        $inStock = array_values(array_filter($data['offers'], fn ($o) => $o['in_stock'] > 0));
        $prices = array_column($inStock, 'price_cents');
        $sorted = $prices;
        sort($sorted);
        self::assertSame($sorted, $prices);
        self::assertSame($prices[0] ?? null, $data['min_price_cents']);
    }

    public function testUnknownSlugIs404(): void
    {
        $data = $this->getJson('/api/products/does-not-exist');

        self::assertResponseStatusCodeSame(404);
        self::assertSame('not_found', $data['error']);
    }

    /**
     * Stock = available keys + reserved keys whose reservation has expired (lazy release).
     * Temporarily marks 3 keys of one offer, then restores them.
     */
    public function testStockCountsExpiredReservationsButNotActiveOnesOrSold(): void
    {
        $db = static::getContainer()->get(Connection::class);
        $offer = $db->fetchAssociative(
            "SELECT o.id, p.slug FROM offers o JOIN products p ON p.id = o.product_id
             WHERE (SELECT count(*) FROM product_keys k WHERE k.offer_id = o.id AND k.status = 'available') >= 3
             ORDER BY o.id LIMIT 1"
        );
        $keyIds = $db->fetchFirstColumn(
            "SELECT id FROM product_keys WHERE offer_id = ? AND status = 'available' ORDER BY id LIMIT 3",
            [$offer['id']],
        );
        $stockOf = function () use ($offer): int {
            $detail = $this->getJson('/api/products/'.$offer['slug']);
            foreach ($detail['offers'] as $o) {
                if ($o['id'] === (int) $offer['id']) {
                    return $o['in_stock'];
                }
            }
            self::fail('offer missing');
        };

        $before = $stockOf();
        try {
            $db->executeStatement("UPDATE product_keys SET status = 'reserved', reserved_until = now() - interval '1 minute' WHERE id = ?", [$keyIds[0]]);
            $db->executeStatement("UPDATE product_keys SET status = 'reserved', reserved_until = now() + interval '10 minutes' WHERE id = ?", [$keyIds[1]]);
            $db->executeStatement("UPDATE product_keys SET status = 'sold' WHERE id = ?", [$keyIds[2]]);

            // expired reservation still counts; active reservation and sold key do not
            self::assertSame($before - 2, $stockOf());
        } finally {
            $db->executeStatement(
                "UPDATE product_keys SET status = 'available', reserved_until = NULL WHERE id IN (?)",
                [$keyIds],
                [\Doctrine\DBAL\ArrayParameterType::INTEGER],
            );
        }
    }
}
