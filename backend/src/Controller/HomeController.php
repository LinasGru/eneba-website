<?php

namespace App\Controller;

use App\Repository\ProductSearchRepository;
use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Server-driven homepage.
 *
 * GET /api/home lists which blocks to show, in which order, and where each block's data lives.
 * The frontend renders them through a type -> component map and fetches each source_url itself,
 * so the homepage changes by editing home_blocks / banners rows — no frontend deploy.
 */
final class HomeController
{
    private const RAIL_SIZE = 12;

    public function __construct(
        private readonly Connection $db,
        private readonly ProductSearchRepository $products,
    ) {
    }

    #[Route('/api/home', methods: ['GET'])]
    public function home(): JsonResponse
    {
        $blocks = $this->db->fetchAllAssociative(
            'SELECT id, type, title, source_url FROM home_blocks WHERE active ORDER BY position, id'
        );

        return $this->cached(array_map(fn (array $b) => [
            'id' => (int) $b['id'],
            'type' => $b['type'],
            'title' => $b['title'],
            'source_url' => $b['source_url'],
        ], $blocks));
    }

    #[Route('/api/blocks/banners', methods: ['GET'])]
    public function banners(): JsonResponse
    {
        $rows = $this->db->fetchAllAssociative(
            'SELECT id, title, subtitle, image_url, cta_url FROM banners WHERE active ORDER BY position, id'
        );

        return $this->cached([
            'items' => array_map(fn (array $r) => ['id' => (int) $r['id']] + $r, $rows),
            'more_url' => null,
        ]);
    }

    #[Route('/api/blocks/bestsellers', methods: ['GET'])]
    public function bestsellers(): JsonResponse
    {
        return $this->cached([
            'items' => $this->products->bestsellers(self::RAIL_SIZE),
            'more_url' => '/store',
        ]);
    }

    #[Route('/api/blocks/deals', methods: ['GET'])]
    public function deals(): JsonResponse
    {
        return $this->cached([
            'items' => $this->products->deals(self::RAIL_SIZE),
            'more_url' => '/store?sort=discount',
        ]);
    }

    /** Homepage content changes rarely; let browsers/CDNs reuse it for a minute. */
    private function cached(array $data): JsonResponse
    {
        $response = new JsonResponse($data);
        $response->setPublic();
        $response->setMaxAge(60);

        return $response;
    }
}
