<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * A sellable item (game, DLC, gift card, subscription) for one platform + region.
 * Prices live on offers; msrp_cents is the reference price used to show discounts.
 *
 * products_title_trgm is really "USING gin (title gin_trgm_ops)", created by hand in the initial
 * migration (attributes cannot express index methods / operator classes). It is declared here by
 * name + column only so that schema diffs recognise it and do not try to drop it.
 */
#[ORM\Entity]
#[ORM\Table(name: 'products')]
#[ORM\Index(name: 'products_platform_idx', columns: ['platform'])]
#[ORM\Index(name: 'products_title_trgm', columns: ['title'])]
class Product
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 200, unique: true)]
    private string $slug;

    #[ORM\Column(length: 200)]
    private string $title;

    #[ORM\Column(type: Types::TEXT)]
    private string $description = '';

    #[ORM\Column(length: 500)]
    private string $imageUrl = '';

    /** e.g. Steam, PlayStation, Xbox, Nintendo */
    #[ORM\Column(length: 40)]
    private string $platform;

    /** e.g. GLOBAL, EUROPE, NORTH AMERICA */
    #[ORM\Column(length: 40)]
    private string $region;

    /** game | dlc | gift_card | subscription */
    #[ORM\Column(length: 20)]
    private string $type;

    #[ORM\Column(length: 40)]
    private string $genre = '';

    #[ORM\Column(type: Types::DATE_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $releaseDate = null;

    #[ORM\Column]
    private int $msrpCents;

    public function __construct(string $slug, string $title, string $platform, string $region, string $type, int $msrpCents)
    {
        $this->slug = $slug;
        $this->title = $title;
        $this->platform = $platform;
        $this->region = $region;
        $this->type = $type;
        $this->msrpCents = $msrpCents;
    }

    public function getId(): ?int { return $this->id; }
    public function getSlug(): string { return $this->slug; }
    public function getTitle(): string { return $this->title; }
    public function getDescription(): string { return $this->description; }
    public function getImageUrl(): string { return $this->imageUrl; }
    public function getPlatform(): string { return $this->platform; }
    public function getRegion(): string { return $this->region; }
    public function getType(): string { return $this->type; }
    public function getGenre(): string { return $this->genre; }
    public function getReleaseDate(): ?\DateTimeImmutable { return $this->releaseDate; }
    public function getMsrpCents(): int { return $this->msrpCents; }
}
