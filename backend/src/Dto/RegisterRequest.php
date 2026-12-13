<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** Body of POST /api/auth/register. Invalid input -> 422 with field violations. */
final class RegisterRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Email(mode: Assert\Email::VALIDATION_MODE_HTML5)]
        #[Assert\Length(max: 180)]
        public readonly string $email = '',

        #[Assert\NotBlank]
        #[Assert\Length(min: 8, max: 128)]
        public readonly string $password = '',
    ) {
    }
}
