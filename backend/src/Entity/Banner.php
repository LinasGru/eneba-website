<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/** Hero carousel slide. Content is data, so marketing can change it without a frontend deploy. */
#[ORM\Entity]
#[ORM\Table(name: 'banners')]
class Banner
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 120)]
    private string $title;

    #[ORM\Column(length: 200)]
    private string $subtitle = '';

    #[ORM\Column(length: 500)]
    private string $imageUrl = '';

    /** Frontend route, e.g. /product/elden-ring-steam-global or /search?q=fifa */
    #[ORM\Column(length: 300)]
    private string $ctaUrl;

    #[ORM\Column]
    private int $position = 0;

    #[ORM\Column]
    private bool $active = true;

    public function __construct(string $title, string $ctaUrl)
    {
        $this->title = $title;
        $this->ctaUrl = $ctaUrl;
    }

    public function getId(): ?int { return $this->id; }
    public function getTitle(): string { return $this->title; }
    public function getSubtitle(): string { return $this->subtitle; }
    public function getImageUrl(): string { return $this->imageUrl; }
    public function getCtaUrl(): string { return $this->ctaUrl; }
    public function getPosition(): int { return $this->position; }
    public function isActive(): bool { return $this->active; }
}
