<?php

namespace App\Entity;

use App\Enum\BlockType;
use Doctrine\ORM\Mapping as ORM;

/**
 * One section of the homepage. GET /api/home returns active blocks by position;
 * the frontend renders each via a type -> component map and fetches its source_url.
 */
#[ORM\Entity]
#[ORM\Table(name: 'home_blocks')]
class HomeBlock
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 20, enumType: BlockType::class)]
    private BlockType $type;

    #[ORM\Column(length: 120)]
    private string $title;

    #[ORM\Column]
    private int $position = 0;

    /** API path the block's data comes from, e.g. /api/blocks/deals */
    #[ORM\Column(length: 300)]
    private string $sourceUrl;

    #[ORM\Column]
    private bool $active = true;

    public function __construct(BlockType $type, string $title, string $sourceUrl)
    {
        $this->type = $type;
        $this->title = $title;
        $this->sourceUrl = $sourceUrl;
    }

    public function getId(): ?int { return $this->id; }
    public function getType(): BlockType { return $this->type; }
    public function getTitle(): string { return $this->title; }
    public function getPosition(): int { return $this->position; }
    public function getSourceUrl(): string { return $this->sourceUrl; }
    public function isActive(): bool { return $this->active; }
}
