<?php

namespace App\Controller;

use Doctrine\DBAL\Connection;
use Lexik\Bundle\JWTAuthenticationBundle\Encoder\JWTEncoderInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Liveness + dependency check. Used by Render's health check and for quick debugging.
 *
 * - db:  SELECT 1. Down -> 503, so a deploy that cannot reach the database is not promoted.
 * - jwt: signs a throwaway token, which proves the key pair and passphrase from the environment
 *        work together. Reported only (still 200): the catalog keeps working without login.
 *        On failure, jwt_problem names the broken piece (a fixed code, never a value) and
 *        jwt_public_key_id is a short hash of the configured PUBLIC key (public information),
 *        so a misconfigured deploy can be diagnosed without shell access or logs.
 */
final class HealthController
{
    public function __construct(
        private readonly Connection $db,
        private readonly JWTEncoderInterface $jwt,
        #[Autowire(env: 'pem:resolve:JWT_SECRET_KEY')] private readonly string $privateKey,
        #[Autowire(env: 'pem:resolve:JWT_PUBLIC_KEY')] private readonly string $publicKey,
        #[Autowire(env: 'trim:JWT_PASSPHRASE')] private readonly string $passphrase,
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

        $body = [
            'status' => $dbOk && $jwtOk ? 'ok' : 'degraded',
            'db' => $dbOk ? 'ok' : 'down',
            'jwt' => $jwtOk ? 'ok' : 'error',
        ];
        if (!$jwtOk) {
            $body += $this->diagnoseJwt();
        }

        return new JsonResponse($body, $dbOk ? 200 : 503);
    }

    /** @return array{jwt_problem: string, jwt_public_key_id?: string} */
    private function diagnoseJwt(): array
    {
        $private = self::read($this->privateKey);
        $public = self::read($this->publicKey);
        $result = static fn (string $problem) => ['jwt_problem' => $problem]
            + ($public !== '' ? ['jwt_public_key_id' => substr(hash('sha256', $public), 0, 12)] : []);

        if ($private === '') {
            return $result('private_key_missing');
        }
        if (!str_contains($private, '-----BEGIN')) {
            return $result('private_key_not_pem');
        }
        $key = openssl_pkey_get_private($private, $this->passphrase);
        if ($key === false) {
            return $result($this->passphrase === '' ? 'passphrase_missing' : 'private_key_unreadable_with_this_passphrase');
        }
        if ($public === '') {
            return $result('public_key_missing');
        }
        $publicKey = openssl_pkey_get_public($public);
        if ($publicKey === false) {
            return $result('public_key_not_pem');
        }
        if (openssl_pkey_get_details($key)['key'] !== openssl_pkey_get_details($publicKey)['key']) {
            return $result('public_key_does_not_match_private_key');
        }

        return $result('keys_valid_but_signing_failed');
    }

    /** Local dev passes file paths; production passes the PEM itself. */
    private static function read(string $keyOrPath): string
    {
        return trim(is_file($keyOrPath) ? (string) file_get_contents($keyOrPath) : $keyOrPath);
    }
}
