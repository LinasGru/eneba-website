<?php

namespace App\Enum;

/** Homepage block types. The frontend maps each type to a React component. */
enum BlockType: string
{
    case Banner = 'banner';
    case Bestsellers = 'bestsellers';
    case Deals = 'deals';
}
