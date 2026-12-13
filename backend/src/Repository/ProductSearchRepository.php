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

    /**
     * Minimum word_similarity for a fuzzy (typo) match, tuned on the seed catalog:
     * real typos/partials score >= 0.55 ("wicher" -> Witcher 0.556, "eldn ring" 0.615, "cyberpnk" 0.667),
     * noise scores <= 0.375 ("witcher" -> "Switch Online", "hades" -> "Halo"). pg_trgm's default 0.6 is too strict.
     */
    private const FUZZY_THRESHOLD = 0.45;

    /** Fuzzy matching only from this many characters (trigrams of 1–2 letters match almost anything). */
    private const FUZZY_MIN_LENGTH = 3;

    /**
     * Search relevance, best first:
     *  1. match tier: title starts with q (3) > a word starts with q (2) > q anywhere (1) > fuzzy only (0)
     *  2. in stock before out of stock
     *  3. word_similarity: how well q matches the best part of the title (typo tolerance)
     *  4. similarity: whole-title closeness, so "Hades" beats "Hades II Deluxe Bundle"
     *  5. more offers first
     */
    private const RELEVANCE_ORDER = <<<'SQL'
        CASE WHEN p.title ILIKE :q_prefix THEN 3
             WHEN p.title ILIKE :q_word_prefix THEN 2
             WHEN p.title ILIKE :q_like THEN 1
             ELSE 0 END DESC,
        (pr.min_price_cents IS NULL),
        word_similarity(:q, p.title) DESC,
        similarity(:q, p.title) DESC,
        pr.offer_count DESC NULLS LAST,
        p.id
        SQL;

    public function __construct(private readonly Connection $db)
    {
    }

    /** Trim, collapse whitespace, cap at 100 chars. Returns '' for "no text query". */
    public static function normalizeQuery(?string $q): string
    {
        $q = trim((string) preg_replace('/\s+/u', ' ', (string) $q));

        return mb_substr($q, 0, 100);
    }

    /** Escape LIKE wildcards so a user's "%" or "_" is matched literally. */
    private static function escapeLike(string $value): string
    {
        return addcslashes($value, '\\%_');
    }

    /**
     * Listing + search. With a text query, results are restricted to matching titles and,
     * for sort=relevance, ordered by RELEVANCE_ORDER.
     *
     * @return array{items: list<array<string, mixed>>, total: int, page: int, pages: int, page_size: int}
     */
    public function search(ProductListQuery $query, int $pageSize = ProductListQuery::PAGE_SIZE): array
    {
        $where = [];
        $params = [];
        $types = [];

        $q = self::normalizeQuery($query->q);
        if ($q !== '') {
            $escaped = self::escapeLike($q);
            $params['q'] = $q;
            $params['q_like'] = '%'.$escaped.'%';
            $params['q_prefix'] = $escaped.'%';
            $params['q_word_prefix'] = '% '.$escaped.'%';
            // "<%" = word_similarity(q, title) >= pg_trgm.word_similarity_threshold, and it can use the GIN index.
            $where[] = mb_strlen($q) >= self::FUZZY_MIN_LENGTH
                ? '(p.title ILIKE :q_like OR :q <% p.title)'
                : 'p.title ILIKE :q_like';
        }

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

        $params['limit'] = $pageSize;
        $params['offset'] = ($query->page - 1) * $pageSize;

        $orderBy = $q !== '' && $query->sort === 'relevance'
            ? self::RELEVANCE_ORDER
            : '(pr.min_price_cents IS NULL), '.self::ORDER_BY[$query->sort];

        $sql = 'WITH '.sprintf(self::PRICES_CTE, self::SELLABLE_KEY).'
            SELECT p.id, p.slug, p.title, p.image_url, p.platform, p.region, p.type, p.msrp_cents,
                   pr.min_price_cents, COALESCE(pr.offer_count, 0) AS offer_count,
                   count(*) OVER () AS total
            FROM products p
            LEFT JOIN prices pr ON pr.product_id = p.id
            '.($where ? 'WHERE '.implode(' AND ', $where) : '').'
            ORDER BY '.$orderBy.'
            LIMIT :limit OFFSET :offset';

        // SET LOCAL only lives until the end of this transaction, so it never leaks to other
        // requests sharing the pooled connection (Neon uses PgBouncer in transaction mode).
        [$rows, $total] = $this->db->transactional(function (Connection $db) use ($sql, $where, $params, $types): array {
            $db->executeStatement('SET LOCAL pg_trgm.word_similarity_threshold = '.self::FUZZY_THRESHOLD);
            $rows = $db->fetchAllAssociative($sql, $params, $types);
            // count(*) OVER () gives the total without a second query; empty page -> count it separately.
            $total = $rows ? (int) $rows[0]['total'] : $this->countOnly($db, $where, $params, $types);

            return [$rows, $total];
        });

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

    /**
     * Homepage "Bestsellers": in-stock products ranked by units sold in PAID orders.
     * Products nobody has bought yet are ordered by their best seller's lifetime sales_count,
     * so the block is meaningful from day one.
     *
     * @return list<array<string, mixed>>
     */
    public function bestsellers(int $limit): array
    {
        return $this->blockQuery(
            'LEFT JOIN (
                 SELECT o.product_id, sum(oi.quantity) AS units
                 FROM order_items oi
                 JOIN orders ord ON ord.id = oi.order_id AND ord.status = \'paid\'
                 JOIN offers o ON o.id = oi.offer_id
                 GROUP BY o.product_id
             ) sold ON sold.product_id = p.id
             LEFT JOIN LATERAL (
                 SELECT max(s.sales_count) AS seller_sales
                 FROM offers o JOIN sellers s ON s.id = o.seller_id
                 WHERE o.product_id = p.id
             ) fame ON true',
            'COALESCE(sold.units, 0) DESC, fame.seller_sales DESC NULLS LAST, p.id',
            $limit,
        );
    }

    /**
     * Homepage "Deals": in-stock products with the biggest discount of the cheapest offer vs MSRP.
     *
     * @return list<array<string, mixed>>
     */
    public function deals(int $limit): array
    {
        return $this->blockQuery(
            '',
            '(p.msrp_cents - pr.min_price_cents)::float / p.msrp_cents DESC, p.id',
            $limit,
            'pr.min_price_cents < p.msrp_cents',
        );
    }

    /** Shared shape for homepage product blocks: only in-stock products, list-item JSON shape. */
    private function blockQuery(string $joins, string $orderBy, int $limit, string $extraWhere = 'true'): array
    {
        $rows = $this->db->fetchAllAssociative(
            'WITH '.sprintf(self::PRICES_CTE, self::SELLABLE_KEY).'
             SELECT p.id, p.slug, p.title, p.image_url, p.platform, p.region, p.type, p.msrp_cents,
                    pr.min_price_cents, pr.offer_count
             FROM products p
             JOIN prices pr ON pr.product_id = p.id   -- inner join: in stock only
             '.$joins.'
             WHERE '.$extraWhere.'
             ORDER BY '.$orderBy.'
             LIMIT :limit',
            ['limit' => $limit],
        );

        return array_map($this->listItem(...), $rows);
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

    private function countOnly(Connection $db, array $where, array $params, array $types): int
    {
        // DBAL binds only the named parameters that appear in the SQL; extra ones (:limit, :q_prefix) are ignored.
        return (int) $db->fetchOne(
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
