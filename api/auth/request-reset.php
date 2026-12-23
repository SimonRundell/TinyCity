<?php
/**
 * POST /api/auth/request-reset.php — { email }
 * Always returns a generic success message, whether or not that email has
 * an account, so this endpoint can't be used to find out who has signed up.
 * If the account exists, emails a reset link valid for 1 hour.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/Mailer.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit();
}

$body = json_decode(file_get_contents('php://input'), true) ?? [];
$email = strtolower(trim($body['email'] ?? ''));

$genericResponse = ['message' => "If an account exists for that email, we've sent a reset link."];

if (filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $db = getDb();
    $stmt = $db->prepare('SELECT id FROM tc_users WHERE email = :email');
    $stmt->execute(['email' => $email]);
    $user = $stmt->fetch();

    if ($user) {
        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $expiresAt = date('Y-m-d H:i:s', time() + 3600);

        $insert = $db->prepare(
            'INSERT INTO tc_password_resets (user_id, token_hash, expires_at) VALUES (:user_id, :token_hash, :expires_at)'
        );
        $insert->execute(['user_id' => $user['id'], 'token_hash' => $tokenHash, 'expires_at' => $expiresAt]);

        $appUrl = rtrim(getConfig()['appUrl'] ?? '', '/');
        $resetUrl = "{$appUrl}/?resetToken={$token}";
        Mailer::sendPasswordReset($email, $resetUrl);
    }
}

echo json_encode($genericResponse);
