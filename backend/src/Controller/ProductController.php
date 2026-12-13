<?php

namespace App\Controller;

use App\Dto\ProductListQuery;
use App\Repository\ProductSearchRepository;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\MapQueryString;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

/** Public catalog endpoints. All reads; no auth. */
#[Route('/api/products')]
final class ProductController
{
    public function __construct(private readonly ProductSearchRepository $products)
    {
    }

    /** GET /api/products?platform=&region=&type=&min_price=&max_price=&sort=&page= */
    #[Route('', methods: ['GET'])]
    public function list(#[MapQueryString(validationFailedStatusCode: 422)] ProductListQuery $query = new ProductListQuery()): JsonResponse
    {
        return new JsonResponse($this->products->search($query));
    }

    /** Options for the store's filter sidebar. Declared before /{slug} so "filters" is not taken as a slug. */
    #[Route('/filters', methods: ['GET'], priority: 10)]
    public function filters(): JsonResponse
    {
        return new JsonResponse($this->products->filterOptions());
    }

    #[Route('/{slug}', methods: ['GET'], requirements: ['slug' => '[a-z0-9-]+'])]
    public function show(string $slug): JsonResponse
    {
        $product = $this->products->findBySlug($slug)
            ?? throw new NotFoundHttpException('Product not found.');

        return new JsonResponse($product);
    }
}
