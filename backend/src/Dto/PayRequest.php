<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Body of POST /api/orders/{id}/pay. Simulated payment: only the card number matters.
 * The number is never stored or logged; responses only echo the last 4 digits.
 */
final class PayRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Regex('/^[\d\s-]{12,23}$/', message: 'Enter a card number.')]
        public readonly string $card_number = '',
    ) {
    }

    /** Digits only ("4242 4242-4242 4242" -> "4242424242424242"). */
    public function digits(): string
    {
        return preg_replace('/\D/', '', $this->card_number) ?? '';
    }
}
