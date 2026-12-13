<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/** One line of an order. unit_price_cents is a snapshot of the offer price at order time. */
#[ORM\Entity]
#[ORM\Table(name: 'order_items')]
class OrderItem
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Order $order;

    #[ORM\ManyToOne, ORM\JoinColumn(nullable: false)]
    private Offer $offer;

    #[ORM\Column]
    private int $unitPriceCents;

    #[ORM\Column]
    private int $quantity;

    public function __construct(Order $order, Offer $offer, int $unitPriceCents, int $quantity)
    {
        $this->order = $order;
        $this->offer = $offer;
        $this->unitPriceCents = $unitPriceCents;
        $this->quantity = $quantity;
    }

    public function getId(): ?int { return $this->id; }
    public function getOrder(): Order { return $this->order; }
    public function getOffer(): Offer { return $this->offer; }
    public function getUnitPriceCents(): int { return $this->unitPriceCents; }
    public function getQuantity(): int { return $this->quantity; }
}
