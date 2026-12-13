<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Body of POST /api/orders: {"items": [{"offer_id": 12, "quantity": 2}, ...]}.
 * Only offer ids and quantities — prices are always read from the database.
 * Any other field the client sends (e.g. "price_cents") is ignored.
 */
final class CreateOrderRequest
{
    public const MAX_LINES = 10;
    public const MAX_QUANTITY = 10;

    /** @param list<array{offer_id: int, quantity: int}> $items */
    public function __construct(
        #[Assert\NotBlank(message: 'The cart is empty.')]
        #[Assert\Count(max: self::MAX_LINES)]
        #[Assert\All([
            new Assert\Collection(
                fields: [
                    'offer_id' => [new Assert\NotNull(), new Assert\Type('int'), new Assert\Positive()],
                    'quantity' => [new Assert\NotNull(), new Assert\Type('int'), new Assert\Range(min: 1, max: self::MAX_QUANTITY)],
                ],
                allowExtraFields: true,
            ),
        ])]
        public readonly array $items = [],
    ) {
    }

    /** Same offer twice in one request -> one line with the summed quantity. @return array<int, int> offer_id => quantity */
    public function quantitiesByOffer(): array
    {
        $result = [];
        foreach ($this->items as $item) {
            $result[$item['offer_id']] = ($result[$item['offer_id']] ?? 0) + $item['quantity'];
        }

        return $result;
    }
}
