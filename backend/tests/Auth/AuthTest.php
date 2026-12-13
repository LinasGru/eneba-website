<?php

namespace App\Tests\Auth;

use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/** Register / login / me, JWT enforcement and login throttling. */
final class AuthTest extends WebTestCase
{
    private const EMAIL_PATTERN = 'authtest-%@example.com';

    private KernelBrowser $client;

    protected function setUp(): void
    {
        // Each test gets its own client IP, so login-throttling counters (stored in the
        // filesystem cache, keyed by IP and email) never carry over between tests or runs.
        $this->client = static::createClient(server: ['REMOTE_ADDR' => '10.'.random_int(0, 255).'.'.random_int(0, 255).'.'.random_int(1, 254)]);
    }

    protected function tearDown(): void
    {
        static::getContainer()->get(Connection::class)
            ->executeStatement('DELETE FROM users WHERE email LIKE ?', [self::EMAIL_PATTERN]);
        parent::tearDown();
    }

    private static function email(): string
    {
        return 'authtest-'.bin2hex(random_bytes(4)).'@example.com';
    }

    /** @return array{0: int, 1: array<string, mixed>} status + decoded body */
    private function post(string $path, array|string $body, ?string $token = null): array
    {
        $headers = ['CONTENT_TYPE' => 'application/json'];
        if ($token !== null) {
            $headers['HTTP_AUTHORIZATION'] = 'Bearer '.$token;
        }
        $this->client->request('POST', $path, server: $headers, content: is_string($body) ? $body : json_encode($body));

        return [$this->client->getResponse()->getStatusCode(), json_decode($this->client->getResponse()->getContent(), true) ?? []];
    }

    /** @return array{0: int, 1: array<string, mixed>} */
    private function me(?string $token): array
    {
        $this->client->request('GET', '/api/auth/me', server: $token === null ? [] : ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);

        return [$this->client->getResponse()->getStatusCode(), json_decode($this->client->getResponse()->getContent(), true) ?? []];
    }

    public function testRegisterReturnsTokenAndStoresOnlyAHash(): void
    {
        $email = self::email();
        [$status, $body] = $this->post('/api/auth/register', ['email' => strtoupper($email), 'password' => 'secret123']);

        self::assertSame(201, $status);
        self::assertNotEmpty($body['token']);
        self::assertSame($email, $body['user']['email'], 'email is normalised to lowercase');
        self::assertArrayNotHasKey('password', $body['user']);

        $hash = static::getContainer()->get(Connection::class)
            ->fetchOne('SELECT password_hash FROM users WHERE email = ?', [$email]);
        self::assertNotSame('secret123', $hash);
        self::assertTrue(password_verify('secret123', $hash), 'stored value is a real password hash');

        // The returned token works immediately.
        [$status, $me] = $this->me($body['token']);
        self::assertSame(200, $status);
        self::assertSame($email, $me['email']);
    }

    public function testDuplicateEmailIsConflictEvenWithDifferentCase(): void
    {
        $email = self::email();
        $this->post('/api/auth/register', ['email' => $email, 'password' => 'secret123']);
        [$status, $body] = $this->post('/api/auth/register', ['email' => strtoupper($email), 'password' => 'other-pass']);

        self::assertSame(409, $status);
        self::assertSame('conflict', $body['error']);
    }

    public function testInvalidRegistrationIs422WithViolations(): void
    {
        [$status, $body] = $this->post('/api/auth/register', ['email' => 'not-an-email', 'password' => 'short']);

        self::assertSame(422, $status);
        self::assertArrayHasKey('email', $body['violations']);
        self::assertArrayHasKey('password', $body['violations']);

        [$status] = $this->post('/api/auth/register', '{broken json');
        self::assertSame(400, $status);
    }

    public function testLoginIsCaseInsensitiveAndReturnsTokenAndUser(): void
    {
        $email = self::email();
        $this->post('/api/auth/register', ['email' => $email, 'password' => 'secret123']);

        [$status, $body] = $this->post('/api/auth/login', ['email' => strtoupper($email), 'password' => 'secret123']);

        self::assertSame(200, $status);
        self::assertSame($email, $body['user']['email']);
        self::assertSame(200, $this->me($body['token'])[0]);
    }

    public function testWrongPasswordAndUnknownEmailGiveTheSameAnswer(): void
    {
        $email = self::email();
        $this->post('/api/auth/register', ['email' => $email, 'password' => 'secret123']);

        $wrongPassword = $this->post('/api/auth/login', ['email' => $email, 'password' => 'wrong-pass']);
        $unknownEmail = $this->post('/api/auth/login', ['email' => self::email(), 'password' => 'wrong-pass']);

        self::assertSame(401, $wrongPassword[0]);
        self::assertSame($wrongPassword, $unknownEmail, 'no account enumeration through login');
    }

    public function testProtectedEndpointRejectsMissingOrBadTokens(): void
    {
        [$status, $body] = $this->me(null);
        self::assertSame(401, $status);
        self::assertSame('unauthorized', $body['error']);

        self::assertSame(401, $this->me('not.a.jwt')[0]);

        // A well-formed token signed with the right key but tampered payload must be rejected.
        $this->post('/api/auth/register', ['email' => $email = self::email(), 'password' => 'secret123']);
        [, $login] = $this->post('/api/auth/login', ['email' => $email, 'password' => 'secret123']);
        [$header, $payload, $signature] = explode('.', $login['token']);
        $forged = rtrim(strtr(base64_encode((string) json_encode(['username' => 'someone-else@example.com'] + json_decode(base64_decode(strtr($payload, '-_', '+/')), true))), '+/', '-_'), '=');
        self::assertSame(401, $this->me("$header.$forged.$signature")[0]);
    }

    public function testSixthFailedLoginWithinAMinuteIsThrottled(): void
    {
        $email = self::email();
        $this->post('/api/auth/register', ['email' => $email, 'password' => 'secret123']);

        for ($i = 1; $i <= 5; ++$i) {
            self::assertSame(401, $this->post('/api/auth/login', ['email' => $email, 'password' => 'wrong-'.$i])[0], "attempt $i");
        }

        [$status, $body] = $this->post('/api/auth/login', ['email' => $email, 'password' => 'wrong-6']);
        self::assertSame(429, $status);
        self::assertSame('too_many_requests', $body['error']);
        self::assertSame('60', $this->client->getResponse()->headers->get('Retry-After'));

        // Even the correct password is refused until the window passes.
        self::assertSame(429, $this->post('/api/auth/login', ['email' => $email, 'password' => 'secret123'])[0]);
    }
}
