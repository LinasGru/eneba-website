<?php

namespace App\Exception;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * An HTTP error with a specific machine-readable code and extra fields, rendered by ApiExceptionListener as
 * {"error": $error, "message": ..., ...$extra} — e.g. {"error": "out_of_stock", "offer_id": 7, "available": 2}.
 */
final class ApiException extends HttpException
{
    /** @param array<string, mixed> $extra */
    public function __construct(int $status, public readonly string $error, string $message, public readonly array $extra = [])
    {
        parent::__construct($status, $message);
    }
}
