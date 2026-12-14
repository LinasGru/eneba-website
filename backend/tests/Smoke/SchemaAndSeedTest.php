<?php

namespace App\Tests\Smoke;

use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * Runs against the Neon "test" branch (backend/.env.test.local), which must be migrated + seeded:
 *   php bin/console doctrine:migrations:migrate -n --env=test && php bin/console app:seed --env=test
 */
final class SchemaAndSeedTest extends WebTestCase
{
    public function testHealthReportsDatabaseOk(): void
    {
        $client = static::createClient();
        $client->request('GET', '/api/health');

        self::assertResponseIsSuccessful();
        self::assertSame(['status' => 'ok', 'db' => 'ok', 'jwt' => 'ok'], json_decode($client->getResponse()->getContent(), true));
    }

    public function testSeedDataAndTrigramIndexExist(): void
    {
        static::bootKernel();
        $db = static::getContainer()->get(Connection::class);

        self::assertGreaterThanOrEqual(60, (int) $db->fetchOne('SELECT count(*) FROM products'));
        self::assertGreaterThan(0, (int) $db->fetchOne("SELECT count(*) FROM product_keys WHERE status = 'available'"));

        $indexDef = (string) $db->fetchOne("SELECT indexdef FROM pg_indexes WHERE indexname = 'products_title_trgm'");
        self::assertStringContainsString('gin (title gin_trgm_ops)', $indexDef);
    }

    public function testDatabaseRejectsNegativePrices(): void
    {
        static::bootKernel();
        $db = static::getContainer()->get(Connection::class);

        $this->expectException(\Doctrine\DBAL\Exception\DriverException::class);
        $db->transactional(fn (Connection $c) => $c->executeStatement('UPDATE offers SET price_cents = -1 WHERE id = (SELECT min(id) FROM offers)'));
    }
}
