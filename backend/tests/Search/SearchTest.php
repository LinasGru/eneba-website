<?php

namespace App\Tests\Search;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * Search behaviour against the seeded Neon "test" branch: typo tolerance, partial names,
 * ranking, autocomplete limits and input safety.
 */
final class SearchTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = static::createClient();
    }

    /** @return list<string> titles from /api/search/suggest */
    private function suggest(string $q): array
    {
        $this->client->request('GET', '/api/search/suggest', ['q' => $q]);
        self::assertResponseIsSuccessful();

        return array_column(json_decode($this->client->getResponse()->getContent(), true)['items'], 'title');
    }

    /** @return array{items: list<array<string, mixed>>, total: int} */
    private function list(array $query): array
    {
        $this->client->request('GET', '/api/products', $query);
        self::assertResponseIsSuccessful();

        return json_decode($this->client->getResponse()->getContent(), true);
    }

    public function testExactNameFindsBaseGamesBeforeDlc(): void
    {
        $titles = $this->suggest('witcher');

        self::assertStringStartsWith('The Witcher 3: Wild Hunt', $titles[0]);
        self::assertStringContainsString('DLC', end($titles), 'base game variants rank above the DLC');
        self::assertNotContains('Nintendo Switch Online 12 Months EUROPE', $titles, '"witcher" must not fuzzy-match "Switch"');
    }

    #[DataProvider('typos')]
    public function testTyposStillFindTheGame(string $typo, string $expectedStart): void
    {
        $titles = $this->suggest($typo);

        self::assertNotEmpty($titles, "no results for '$typo'");
        self::assertStringStartsWith($expectedStart, $titles[0]);
    }

    public static function typos(): iterable
    {
        yield 'missing letter' => ['wicher', 'The Witcher 3'];
        yield 'missing letter in first word' => ['eldn ring', 'Elden Ring'];
        yield 'missing vowel' => ['cyberpnk', 'Cyberpunk 2077'];
        yield 'missing letter at end' => ['minecrft', 'Minecraft'];
        yield 'wrong word' => ['hollow night', 'Hollow Knight'];
    }

    public function testPartialNameMatches(): void
    {
        self::assertStringStartsWith('Cyberpunk 2077', $this->suggest('cyber')[0]);
        self::assertStringStartsWith('Xbox Game Pass', $this->suggest('game pas')[0]);
    }

    public function testTitlePrefixOutranksMatchesInsideTheTitle(): void
    {
        // "Hades ..." starts with the query; nothing unrelated is fuzzy-matched in.
        $titles = $this->suggest('hades');

        self::assertNotEmpty($titles);
        foreach ($titles as $title) {
            self::assertStringStartsWith('Hades', $title);
        }
    }

    public function testSuggestReturnsAtMostSixAndNothingForShortQueries(): void
    {
        self::assertLessThanOrEqual(6, count($this->suggest('key')));
        self::assertSame([], $this->suggest('x'));
        self::assertSame([], $this->suggest('   '));
    }

    public function testLikeWildcardsAreMatchedLiterally(): void
    {
        self::assertSame(0, $this->list(['q' => '%%'])['total']);
        self::assertSame(0, $this->list(['q' => '__'])['total']);
    }

    public function testSearchCombinesWithFiltersAndSort(): void
    {
        $data = $this->list(['q' => 'witcher', 'platform' => 'Steam', 'sort' => 'price_asc']);

        self::assertGreaterThan(0, $data['total']);
        foreach ($data['items'] as $item) {
            self::assertSame('Steam', $item['platform']);
            self::assertStringContainsString('Witcher', $item['title']);
        }
        $prices = array_values(array_filter(array_column($data['items'], 'min_price_cents'), fn ($p) => $p !== null));
        $sorted = $prices;
        sort($sorted);
        self::assertSame($sorted, $prices);
    }

    public function testNoMatchesGivesEmptyPage(): void
    {
        $data = $this->list(['q' => 'zzzzqqqq']);

        self::assertSame(0, $data['total']);
        self::assertSame([], $data['items']);
    }

    public function testOverlongQueryIsRejected(): void
    {
        $this->client->request('GET', '/api/products', ['q' => str_repeat('a', 101)]);
        self::assertResponseStatusCodeSame(422);
    }
}
