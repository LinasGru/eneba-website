<?php

namespace App\Controller;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * GET / — tiny index so visiting the API's root URL (browsers, uptime pings) returns 200
 * instead of logging a 404.
 */
final class RootController
{
    #[Route('/', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        return new JsonResponse(['name' => 'KeyBay API', 'health' => '/api/health']);
    }
}
