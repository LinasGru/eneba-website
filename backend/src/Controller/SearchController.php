<?php

namespace App\Controller;

use App\Dto\ProductListQuery;
use App\Repository\ProductSearchRepository;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Autocomplete for the header search box. Same matching and ranking as
 * GET /api/products?q=... (ProductSearchRepository), limited to the top 6.
 */
final class SearchController
{
    public const LIMIT = 6;
    public const MIN_LENGTH = 2;

    public function __construct(private readonly ProductSearchRepository $products)
    {
    }

    #[Route('/api/search/suggest', methods: ['GET'])]
    public function suggest(Request $request): JsonResponse
    {
        $q = ProductSearchRepository::normalizeQuery($request->query->getString('q'));

        $items = mb_strlen($q) < self::MIN_LENGTH
            ? []
            : $this->products->search(new ProductListQuery(q: $q), self::LIMIT)['items'];

        $response = new JsonResponse(['query' => $q, 'items' => $items]);
        // Same query typed again within 30 s (or by another visitor) can be served from cache.
        $response->setPublic();
        $response->setMaxAge(30);

        return $response;
    }
}
