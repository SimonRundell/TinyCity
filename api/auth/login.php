<?php
/**
 * POST /api/auth/login.php — { email, password }
 * Returns { token, user: { id, email, displayName } }.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/Auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit();
}

$body = json_decode(file_get_contents('php://input'), true) ?? [];
$email = strtolower(trim($body['email'] ?? ''));
$password = (string) ($body['password'] ?? '');

$db = getDb();
$stmt = $db->prepare('SELECT id, email, password_hash, display_name FROM tc_users WHERE email = :email');
$stmt->execute(['email' => $email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Incorrect email or password.']);
    exit();
}

echo json_encode([
    'token' => Auth::issueToken((int) $user['id'], $user['email']),
    'user' => ['id' => (int) $user['id'], 'email' => $user['email'], 'displayName' => $user['display_name']],
]);
