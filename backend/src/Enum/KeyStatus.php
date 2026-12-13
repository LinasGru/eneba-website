<?php

namespace App\Enum;

/**
 * Lifecycle of one product key:
 * available -> reserved (checkout, 15 min) -> sold (payment ok)
 *                       \-> available again (payment declined, or lazily once reserved_until has passed)
 */
enum KeyStatus: string
{
    case Available = 'available';
    case Reserved = 'reserved';
    case Sold = 'sold';
}
