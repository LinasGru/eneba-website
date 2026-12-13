<?php

namespace App\Controller;

use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Liveness + DB check. Used by Render's health check and for quick debugging.
 * Returns 503 when the database is unreachable so a broken deploy is visible.
 */
final class HealthController
{
    public function __construct(private readonly Connection $db)
    {
    }

    #[Route('/api/health', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        try {
            $this->db->executeQuery('SELECT 1');
            $dbOk = true;
        } catch (\Throwable) {
            $dbOk = false;
        }

        return new JsonResponse(
            ['status' => $dbOk ? 'ok' : 'degraded', 'db' => $dbOk ? 'ok' : 'down'],
            $dbOk ? 200 : 503,
        );
    }
}
