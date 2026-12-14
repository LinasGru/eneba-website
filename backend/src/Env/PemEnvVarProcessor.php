<?php

namespace App\Env;

use Symfony\Component\DependencyInjection\EnvVarProcessorInterface;

/**
 * "%env(pem:JWT_SECRET_KEY)%": makes a key from an environment variable usable however it was pasted.
 *
 * Dashboards (Render, CI) often mangle multi-line values: newlines become spaces or a literal "\n".
 * This rebuilds a standard PEM (header, base64 body in 64-char lines, footer). It also accepts the
 * whole PEM base64-encoded on one line, and passes anything else through unchanged (e.g. a file path,
 * which is what local development uses).
 */
final class PemEnvVarProcessor implements EnvVarProcessorInterface
{
    public function getEnv(string $prefix, string $name, \Closure $getEnv): string
    {
        $value = trim((string) $getEnv($name));

        if (!str_contains($value, '-----BEGIN')) {
            $decoded = base64_decode($value, true);

            return $decoded !== false && str_contains($decoded, '-----BEGIN') ? self::normalize($decoded) : $value;
        }

        return self::normalize($value);
    }

    public static function normalize(string $pem): string
    {
        $pem = str_replace(['\r\n', '\n', '\r'], "\n", trim($pem)); // literal backslash-n sequences
        if (!preg_match('/^(-----BEGIN [A-Z ]+-----)(.*?)(-----END [A-Z ]+-----)$/s', $pem, $m) || str_contains($m[2], ':')) {
            return $pem; // not a single plain PEM block (e.g. legacy headers): leave it alone
        }

        $body = (string) preg_replace('/\s+/', '', $m[2]);

        return $m[1]."\n".chunk_split($body, 64, "\n").$m[3]."\n";
    }

    public static function getProvidedTypes(): array
    {
        return ['pem' => 'string'];
    }
}
