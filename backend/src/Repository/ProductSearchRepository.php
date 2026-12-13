<?php

namespace App\Repository;

use App\Dto\ProductListQuery;
use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;

/**
 * Catalog read queries in plain SQL (DBAL): listing with filters/sort/pagination,
 * filter options, and product detail with offers.
 *
 * Why SQL instead of the ORM here: price and stock are aggregates over offers and keys,
 * and search (F5) needs pg_trgm functions — both are clearer as one SQL statement.
 * Every value is a bound parameter; only whitelisted ORDER BY fragments are concatenated.
 */
final class ProductSearchRepository
{
    /**
     * A key can be sold if it is available, or reserved but the reservation has expired
     * (expired reservations are released lazily - no cron job).
     */
    public const SELLABLE_KEY = "(k.status = 'available' OR (k.status = 'reserved' AND k.reserved_until < now()))";

    /**
     * Cheapest in-stock offer per product + number of in-stock offers.
     * Products without stock get NULL price (still listed, sorted last).
     */
    private const PRICES_CTE = <<<'SQL'
        prices AS (
            SELECT o.product_id, min(o.price_cents) AS min_price_cents, count(*) AS offer_count
            FROM offers o
            WHERE EXISTS (SELECT 1 FROM product_keys k WHERE k.offer_id = o.id AND %s)
            GROUP BY o.product_id
        )
        SQL;

    /** Whitelisted ORDER BY clauses. In-stock products always come first. */
    private const ORDER_BY = [
        'relevance' => 'pr.offer_count DESC NULLS LAST, p.id',
        'price_asc' => 'pr.min_price_cents ASC NULLS LAST, p.id',
        'price_desc' => 'pr.min_price_cents DESC NULLS LAST, p.id',
        'newest' => 'p.release_date DESC NULLS LAST, p.id',
        'discount' => '(p.msrp_cents - pr.min_price_cents)::float / p.msrp_cents DESC NULLS LAST, p.id',
    ];

    public function __construct(private readonly Connection $db)
    {
    }

    /**
     * @return array{items: list<array<string, mixed>>, total: int, page: int, pages: int, page_size: int}
     */
    public function search(ProductListQuery $query): array
    {
        $where = [];
        $params = [];
        $types = [];

        foreach (['platform', 'region', 'type'] as $field) {
            $values = ProductListQuery::csv($query->{$field});
            if ($values !== []) {
                $where[] = "p.$field IN (:$field)";
                $params[$field] = $values;
                $types[$field] = ArrayParameterType::STRING;
            }
        }
        if ($query->min_price !== null) {
            $where[] = 'pr.min_price_cents >= :min_price';
            $params['min_price'] = $query->min_price;
        }
        if ($query->max_price !== null) {
            $where[] = 'pr.min_price_cents <= :max_price';
            $params['max_price'] = $query->max_price;
        }

        $pageSize = ProductListQuery::PAGE_SIZE;
        $params['limit'] = $pageSize;
        $params['offset'] = ($query->page - 1) * $pageSize;

        $sql = 'WITH '.sprintf(self::PRICES_CTE, self::SELLABLE_KEY).'
            SELECT p.id, p.slug, p.title, p.image_url, p.platform, p.region, p.type, p.msrp_cents,
                   pr.min_price_cents, COALESCE(pr.offer_count, 0) AS offer_count,
                   count(*) OVER () AS total
            FROM products p
            LEFT JOIN prices pr ON pr.product_id = p.id
            '.($where ? 'WHERE '.implode(' AND ', $where) : '').'
            ORDER BY (pr.min_price_cents IS NULL), '.self::ORDER_BY[$query->sort].'
            LIMIT :limit OFFSET :offset';

        $rows = $this->db->fetchAllAssociative($sql, $params, $types);

        // count(*) OVER () gives the total without a second query; empty page -> count it separately.
        $total = $rows ? (int) $rows[0]['total'] : $this->countOnly($where, $params, $types);

        return [
            'items' => array_map($this->listItem(...), $rows),
            'total' => $total,
            'page' => $query->page,
            'pages' => (int) ceil($total / $pageSize),
            'page_size' => $pageSize,
        ];
    }

    /** @return array{platforms: list<string>, regions: list<string>, types: list<string>, price: array{min: int, max: int}} */
    public function filterOptions(): array
    {
        $col = fn (string $c) => $this->db->fetchFirstColumn("SELECT DISTINCT $c FROM products ORDER BY $c");
        $price = $this->db->fetchAssociative('SELECT COALESCE(min(price_cents), 0) AS min, COALESCE(max(price_cents), 0) AS max FROM offers');

        return [
            'platforms' => $col('platform'),
            'regions' => $col('region'),
            'types' => $col('type'),
            'price' => ['min' => (int) $price['min'], 'max' => (int) $price['max']],
        ];
    }

    /** Product + all its offers (cheapest first, out-of-stock last), or null if the slug is unknown. */
    public function findBySlug(string $slug): ?array
    {
        $product = $this->db->fetchAssociative(
            'SELECT id, slug, title, description, image_url, platform, region, type, genre, release_date, msrp_cents
             FROM products WHERE slug = :slug',
            ['slug' => $slug],
        );
        if ($product === false) {
            return null;
        }

        $offers = $this->db->fetchAllAssociative(
            'SELECT o.id, o.price_cents, s.id AS seller_id, s.name AS seller_name, s.rating AS seller_rating,
                    s.sales_count AS seller_sales_count,
                    count(k.id) FILTER (WHERE '.self::SELLABLE_KEY.') AS in_stock
             FROM offers o
             JOIN sellers s ON s.id = o.seller_id
             LEFT JOIN product_keys k ON k.offer_id = o.id
             WHERE o.product_id = :id
             GROUP BY o.id, s.id
             ORDER BY (count(k.id) FILTER (WHERE '.self::SELLABLE_KEY.') = 0), o.price_cents, o.id',
            ['id' => $product['id']],
        );

        $offers = array_map(fn (array $o) => [
            'id' => (int) $o['id'],
            'price_cents' => (int) $o['price_cents'],
            'in_stock' => (int) $o['in_stock'],
            'seller' => [
                'id' => (int) $o['seller_id'],
                'name' => $o['seller_name'],
                'rating' => (float) $o['seller_rating'],
                'sales_count' => (int) $o['seller_sales_count'],
            ],
        ], $offers);

        $inStock = array_values(array_filter($offers, fn (array $o) => $o['in_stock'] > 0));

        return [
            'id' => (int) $product['id'],
            'slug' => $product['slug'],
            'title' => $product['title'],
            'description' => $product['description'],
            'image_url' => $product['image_url'],
            'platform' => $product['platform'],
            'region' => $product['region'],
            'type' => $product['type'],
            'genre' => $product['genre'],
            'release_date' => $product['release_date'],
            'msrp_cents' => (int) $product['msrp_cents'],
            'min_price_cents' => $inStock ? $inStock[0]['price_cents'] : null,
            'offers' => $offers,
        ];
    }

    private function countOnly(array $where, array $params, array $types): int
    {
        unset($params['limit'], $params['offset']);

        return (int) $this->db->fetchOne(
            'WITH '.sprintf(self::PRICES_CTE, self::SELLABLE_KEY).'
             SELECT count(*) FROM products p LEFT JOIN prices pr ON pr.product_id = p.id
             '.($where ? 'WHERE '.implode(' AND ', $where) : ''),
            $params,
            $types,
        );
    }

    /** Shape of one product card in list responses. */
    private function listItem(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'slug' => $r['slug'],
            'title' => $r['title'],
            'image_url' => $r['image_url'],
            'platform' => $r['platform'],
            'region' => $r['region'],
            'type' => $r['type'],
            'msrp_cents' => (int) $r['msrp_cents'],
            'min_price_cents' => $r['min_price_cents'] === null ? null : (int) $r['min_price_cents'],
            'offer_count' => (int) $r['offer_count'],
        ];
    }
}
