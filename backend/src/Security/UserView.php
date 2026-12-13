<?php

namespace App\Security;

use App\Entity\User;

/** The public JSON shape of a user (never includes the password hash). */
final class UserView
{
    /** @return array{id: int|null, email: string, created_at: string} */
    public static function of(User $user): array
    {
        return [
            'id' => $user->getId(),
            'email' => $user->getEmail(),
            'created_at' => $user->getCreatedAt()->format(\DATE_ATOM),
        ];
    }
}
