<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Query string of GET /api/products, mapped and validated by #[MapQueryString].
 * Invalid values -> 422 with a "violations" map (see ApiExceptionListener).
 *
 * platform / region / type accept a comma-separated list: ?platform=Steam,Xbox
 * min_price / max_price are EUR cents, like every amount in the API.
 */
final class ProductListQuery
{
    public const SORTS = ['relevance', 'price_asc', 'price_desc', 'newest', 'discount'];
    public const PAGE_SIZE = 24;

    public function __construct(
        #[Assert\Length(max: 100)]
        public readonly ?string $q = null,

        #[Assert\Length(max: 200)]
        public readonly ?string $platform = null,

        #[Assert\Length(max: 200)]
        public readonly ?string $region = null,

        #[Assert\Length(max: 200)]
        public readonly ?string $type = null,

        #[Assert\PositiveOrZero]
        public readonly ?int $min_price = null,

        #[Assert\PositiveOrZero]
        public readonly ?int $max_price = null,

        #[Assert\Choice(choices: self::SORTS)]
        public readonly string $sort = 'relevance',

        #[Assert\Range(min: 1, max: 1000)]
        public readonly int $page = 1,
    ) {
    }

    /** @return list<string> */
    public static function csv(?string $value): array
    {
        if ($value === null) {
            return [];
        }

        return array_values(array_filter(array_map('trim', explode(',', $value)), fn (string $v) => $v !== ''));
    }
}
