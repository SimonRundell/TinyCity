<?php
/**
 * GET /api/auth/me.php — requires Authorization: Bearer <token>.
 * Returns { user: { id, email, displayName } }, for restoring a session on
 * page load from a token already saved in the browser.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/Auth.php';

$payload = Auth::requireUser();

$stmt = getDb()->prepare('SELECT id, email, display_name FROM tc_users WHERE id = :id');
$stmt->execute(['id' => $payload['sub']]);
$user = $stmt->fetch();

if (!$user) {
    http_response_code(401);
    echo json_encode(['error' => 'Account no longer exists.']);
    exit();
}

echo json_encode([
    'user' => ['id' => (int) $user['id'], 'email' => $user['email'], 'displayName' => $user['display_name']],
]);
