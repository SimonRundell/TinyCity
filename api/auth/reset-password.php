<?php
/**
 * POST /api/auth/reset-password.php — { token, newPassword }
 * Consumes a password-reset token minted by request-reset.php.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit();
}

$body = json_decode(file_get_contents('php://input'), true) ?? [];
$token = (string) ($body['token'] ?? '');
$newPassword = (string) ($body['newPassword'] ?? '');

if ($token === '') {
    http_response_code(422);
    echo json_encode(['error' => 'Missing reset token.']);
    exit();
}
if (strlen($newPassword) < 8) {
    http_response_code(422);
    echo json_encode(['error' => 'Password must be at least 8 characters.']);
    exit();
}

$db = getDb();
$tokenHash = hash('sha256', $token);

$stmt = $db->prepare(
    'SELECT id, user_id FROM tc_password_resets
     WHERE token_hash = :hash AND used_at IS NULL AND expires_at > NOW()'
);
$stmt->execute(['hash' => $tokenHash]);
$reset = $stmt->fetch();

if (!$reset) {
    http_response_code(400);
    echo json_encode(['error' => 'This reset link is invalid or has expired. Request a new one.']);
    exit();
}

$db->beginTransaction();
$update = $db->prepare('UPDATE tc_users SET password_hash = :hash WHERE id = :id');
$update->execute(['hash' => password_hash($newPassword, PASSWORD_DEFAULT), 'id' => $reset['user_id']]);
$markUsed = $db->prepare('UPDATE tc_password_resets SET used_at = NOW() WHERE id = :id');
$markUsed->execute(['id' => $reset['id']]);
$db->commit();

echo json_encode(['message' => 'Password updated — you can log in now.']);
