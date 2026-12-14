<?php

namespace App\Controller;

use Doctrine\DBAL\Connection;
use Lexik\Bundle\JWTAuthenticationBundle\Encoder\JWTEncoderInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Liveness + dependency check. Used by Render's health check and for quick debugging.
 *
 * - db:  SELECT 1. Down -> 503, so a deploy that cannot reach the database is not promoted.
 * - jwt: signs a throwaway token, which proves the key pair and passphrase from the environment
 *        work together. Reported only (still 200): the catalog keeps working without login.
 * Only "ok"/"down"/"error" is exposed — never a reason or a key detail.
 */
final class HealthController
{
    public function __construct(
        private readonly Connection $db,
        private readonly JWTEncoderInterface $jwt,
    ) {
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

        try {
            $jwtOk = $this->jwt->encode(['health' => true, 'exp' => time() + 60]) !== '';
        } catch (\Throwable) {
            $jwtOk = false;
        }

        return new JsonResponse(
            [
                'status' => $dbOk && $jwtOk ? 'ok' : 'degraded',
                'db' => $dbOk ? 'ok' : 'down',
                'jwt' => $jwtOk ? 'ok' : 'error',
            ],
            $dbOk ? 200 : 503,
        );
    }
}
