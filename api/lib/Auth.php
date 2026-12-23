<?php
/**
 * Auth.php — issues and verifies the bearer JWT every authenticated
 * endpoint relies on.
 */

require_once __DIR__ . '/Jwt.php';
require_once __DIR__ . '/../config.php';

class Auth
{
    public static function issueToken(int $userId, string $email): string
    {
        $config = getConfig();
        $ttlDays = $config['jwtTtlDays'] ?? 30;
        $payload = [
            'sub' => $userId,
            'email' => $email,
            'iat' => time(),
            'exp' => time() + ($ttlDays * 86400),
        ];
        return Jwt::encode($payload, $config['jwtSecret']);
    }

    /**
     * Verifies the current request's Authorization: Bearer token.
     * Sends 401 and exits if it's missing, invalid or expired.
     * @return array the decoded payload (sub = user id, email)
     */
    public static function requireUser(): array
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (!$header && function_exists('apache_request_headers')) {
            // Some Apache/PHP setups don't populate HTTP_AUTHORIZATION in $_SERVER.
            $headers = apache_request_headers();
            $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        }
        if (!preg_match('/^Bearer\s+(.+)$/i', $header, $m)) {
            self::unauthorized();
        }

        $payload = Jwt::decode($m[1], getConfig()['jwtSecret']);
        if (!$payload || !isset($payload['sub'])) {
            self::unauthorized();
        }
        return $payload;
    }

    private static function unauthorized(): void
    {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated.']);
        exit();
    }
}
