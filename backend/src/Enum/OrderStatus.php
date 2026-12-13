<?php

namespace App\Enum;

/**
 * pending: keys reserved, waiting for payment (15 min)
 * paid:    payment ok, keys sold and delivered
 * failed:  card declined, keys released
 * expired: reservation ran out before payment, keys released
 */
enum OrderStatus: string
{
    case Pending = 'pending';
    case Paid = 'paid';
    case Failed = 'failed';
    case Expired = 'expired';
}
