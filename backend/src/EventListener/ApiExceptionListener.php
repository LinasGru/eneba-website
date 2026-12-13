<?php

namespace App\EventListener;

use App\Exception\ApiException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Turns every exception under /api into JSON: {"error": "...", "message": "...", "violations"?: {...}}.
 *
 * - HttpException (404, 409, 422, ...) keeps its status and message.
 * - Validation failures (from #[MapRequestPayload]) list field => message.
 * - Anything else is a 500 with a generic message; details only in debug mode.
 *
 * Security (401/403) is handled earlier by the firewall's own listener and JWT bundle.
 */
#[AsEventListener(event: KernelEvents::EXCEPTION)]
final class ApiExceptionListener
{
    public function __construct(
        #[Autowire('%kernel.debug%')] private readonly bool $debug,
    ) {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        if (!str_starts_with($event->getRequest()->getPathInfo(), '/api')) {
            return;
        }

        $e = $event->getThrowable();
        $status = $e instanceof HttpExceptionInterface ? $e->getStatusCode() : 500;

        $body = [
            'error' => $this->errorCode($status),
            'message' => $status < 500 || $this->debug ? $e->getMessage() : 'Internal server error',
        ];

        if ($e instanceof ApiException) {
            $body = ['error' => $e->error, 'message' => $e->getMessage()] + $e->extra;
        }

        $validation = $e->getPrevious();
        if ($validation instanceof ValidationFailedException) {
            $body['message'] = 'Validation failed';
            foreach ($validation->getViolations() as $v) {
                $body['violations'][$v->getPropertyPath()] = $v->getMessage();
            }
        }

        $headers = $e instanceof HttpExceptionInterface ? $e->getHeaders() : [];
        $event->setResponse(new JsonResponse($body, $status, $headers));
    }

    private function errorCode(int $status): string
    {
        return match ($status) {
            400 => 'bad_request',
            401 => 'unauthorized',
            402 => 'payment_declined',
            403 => 'forbidden',
            404 => 'not_found',
            405 => 'method_not_allowed',
            409 => 'conflict',
            422 => 'unprocessable_entity',
            429 => 'too_many_requests',
            default => $status >= 500 ? 'server_error' : 'error',
        };
    }
}
