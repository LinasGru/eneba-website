<?php

namespace App\Security;

use App\Entity\User;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationFailureEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Events;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

/**
 * Adapts the JWT bundle's responses to this API's shapes:
 * - successful login returns {token, user} (same as register), so the frontend needs no extra /me call;
 * - missing / invalid / expired token -> 401 {"error": "unauthorized", "message": ...}.
 */
final class JwtResponseListener
{
    #[AsEventListener(event: Events::AUTHENTICATION_SUCCESS)]
    public function onLoginSuccess(AuthenticationSuccessEvent $event): void
    {
        $user = $event->getUser();
        if ($user instanceof User) {
            $event->setData($event->getData() + ['user' => UserView::of($user)]);
        }
    }

    #[AsEventListener(event: Events::JWT_NOT_FOUND)]
    public function onTokenMissing(AuthenticationFailureEvent $event): void
    {
        $event->setResponse($this->unauthorized('Authentication required.'));
    }

    #[AsEventListener(event: Events::JWT_INVALID)]
    public function onTokenInvalid(AuthenticationFailureEvent $event): void
    {
        $event->setResponse($this->unauthorized('Invalid token. Please log in again.'));
    }

    #[AsEventListener(event: Events::JWT_EXPIRED)]
    public function onTokenExpired(AuthenticationFailureEvent $event): void
    {
        $event->setResponse($this->unauthorized('Session expired. Please log in again.'));
    }

    private function unauthorized(string $message): JsonResponse
    {
        return new JsonResponse(
            ['error' => 'unauthorized', 'message' => $message],
            Response::HTTP_UNAUTHORIZED,
            ['WWW-Authenticate' => 'Bearer'],
        );
    }
}
