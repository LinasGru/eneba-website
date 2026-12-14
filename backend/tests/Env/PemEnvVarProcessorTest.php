<?php

namespace App\Tests\Env;

use App\Env\PemEnvVarProcessor;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class PemEnvVarProcessorTest extends TestCase
{
    private const BODY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAu1SU1LfVLPHCozMxH2Mo4lgOEePzNm0tRgeLezV6ffAt0gunVTLw7onLRnrq0/IzW7yWR7QkrmBL7jTKEn5u+qKhbwKfBstIs+bMY2Zkp18gnTxKLxoS2tFczGkPLPgizskuemMghRniWaoLcyehkd3qqGElvW/VDL5AaWTg0nLVkjRo9z+40RQzuVaE8AkAFmxZzow3x+VJYKdjykkJ0iT9wCS0DRTXu269V264Vf/3jvredZiKRkgwlL9xNAwxXFg0x/XFw005UWVRIkdgcKWTjpBP2dPwVZ4WWC+9aGVd+Gyn1o0CLelf4rEjGoXbAAEgAqeGUxrcIlbjXfbcmwIDAQAB';

    private static function pem(): string
    {
        return "-----BEGIN PUBLIC KEY-----\n".chunk_split(self::BODY, 64, "\n")."-----END PUBLIC KEY-----\n";
    }

    private function process(string $value): string
    {
        return (new PemEnvVarProcessor())->getEnv('pem', 'KEY', fn () => $value);
    }

    #[DataProvider('mangledForms')]
    public function testRebuildsAStandardPem(string $value): void
    {
        self::assertSame(self::pem(), $this->process($value));
    }

    public static function mangledForms(): iterable
    {
        $pem = self::pem();
        yield 'already correct' => [$pem];
        yield 'newlines became spaces' => [str_replace("\n", ' ', $pem)];
        yield 'literal \n sequences' => [str_replace("\n", '\n', $pem)];
        yield 'windows newlines + padding' => ["  \r\n".str_replace("\n", "\r\n", $pem)."\r\n  "];
        yield 'one long line' => ['-----BEGIN PUBLIC KEY-----'.self::BODY.'-----END PUBLIC KEY-----'];
        yield 'base64 of the whole PEM' => [base64_encode($pem)];
    }

    public function testFilePathsPassThrough(): void
    {
        self::assertSame('%kernel.project_dir%/config/jwt/private.pem', $this->process('%kernel.project_dir%/config/jwt/private.pem'));
    }
}
