<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/** One seller's price for one product. Stock = that offer's available product_keys. */
#[ORM\Entity]
#[ORM\Table(name: 'offers')]
#[ORM\Index(name: 'offers_product_price_idx', columns: ['product_id', 'price_cents'])]
#[ORM\UniqueConstraint(name: 'offers_product_seller_uniq', columns: ['product_id', 'seller_id'])]
class Offer
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Product $product;

    #[ORM\ManyToOne, ORM\JoinColumn(nullable: false)]
    private Seller $seller;

    /** EUR cents. The only source of truth for prices — the client never sends prices. */
    #[ORM\Column]
    private int $priceCents;

    public function __construct(Product $product, Seller $seller, int $priceCents)
    {
        $this->product = $product;
        $this->seller = $seller;
        $this->priceCents = $priceCents;
    }

    public function getId(): ?int { return $this->id; }
    public function getProduct(): Product { return $this->product; }
    public function getSeller(): Seller { return $this->seller; }
    public function getPriceCents(): int { return $this->priceCents; }
}
