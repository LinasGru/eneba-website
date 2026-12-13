<?php

namespace App\Security;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;
use Symfony\Component\Security\Http\Authentication\AuthenticationFailureHandlerInterface;

/**
 * Failed POST /api/auth/login, in the API's error format.
 * - throttled (login_throttling) -> 429
 * - anything else -> 401 with one generic message, so the response never reveals
 *   whether the email is registered.
 */
final class LoginFailureHandler implements AuthenticationFailureHandlerInterface
{
    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): Response
    {
        if ($exception instanceof TooManyLoginAttemptsAuthenticationException) {
            return new JsonResponse(
                ['error' => 'too_many_requests', 'message' => 'Too many failed login attempts. Try again in a minute.'],
                Response::HTTP_TOO_MANY_REQUESTS,
                ['Retry-After' => '60'],
            );
        }

        return new JsonResponse(
            ['error' => 'unauthorized', 'message' => 'Invalid email or password.'],
            Response::HTTP_UNAUTHORIZED,
        );
    }
}
