<?php

namespace App\Entity;

use App\Enum\KeyStatus;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * One activation code. Reservation/sale is done with raw SQL in OrderService
 * (SELECT ... FOR UPDATE SKIP LOCKED); this entity documents the schema.
 */
#[ORM\Entity]
#[ORM\Table(name: 'product_keys')]
#[ORM\Index(name: 'product_keys_offer_status_idx', columns: ['offer_id', 'status'])]
#[ORM\Index(name: 'product_keys_order_item_idx', columns: ['order_item_id'])]
class ProductKey
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Offer $offer;

    #[ORM\Column(length: 64, unique: true)]
    private string $code;

    #[ORM\Column(length: 16, enumType: KeyStatus::class)]
    private KeyStatus $status = KeyStatus::Available;

    /** Only meaningful while status = reserved; past it the key counts as available again. */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $reservedUntil = null;

    /** The order item that reserved / bought this key. */
    #[ORM\ManyToOne, ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?OrderItem $orderItem = null;

    public function __construct(Offer $offer, string $code)
    {
        $this->offer = $offer;
        $this->code = $code;
    }

    public function getId(): ?int { return $this->id; }
    public function getOffer(): Offer { return $this->offer; }
    public function getCode(): string { return $this->code; }
    public function getStatus(): KeyStatus { return $this->status; }
    public function getReservedUntil(): ?\DateTimeImmutable { return $this->reservedUntil; }
    public function getOrderItem(): ?OrderItem { return $this->orderItem; }
}
