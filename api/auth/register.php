<?php
/**
 * POST /api/auth/register.php — { email, password, displayName }
 * Creates an account and logs it straight in.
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
$displayName = trim($body['displayName'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(422);
    echo json_encode(['error' => 'Enter a valid email address.']);
    exit();
}
if (strlen($password) < 8) {
    http_response_code(422);
    echo json_encode(['error' => 'Password must be at least 8 characters.']);
    exit();
}
if ($displayName === '' || mb_strlen($displayName) > 60) {
    http_response_code(422);
    echo json_encode(['error' => 'Enter a display name up to 60 characters.']);
    exit();
}

$db = getDb();

$existing = $db->prepare('SELECT id FROM tc_users WHERE email = :email');
$existing->execute(['email' => $email]);
if ($existing->fetch()) {
    http_response_code(409);
    echo json_encode(['error' => 'An account with that email already exists.']);
    exit();
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$insert = $db->prepare('INSERT INTO tc_users (email, password_hash, display_name) VALUES (:email, :hash, :name)');
$insert->execute(['email' => $email, 'hash' => $hash, 'name' => $displayName]);
$userId = (int) $db->lastInsertId();

echo json_encode([
    'token' => Auth::issueToken($userId, $email),
    'user' => ['id' => $userId, 'email' => $email, 'displayName' => $displayName],
]);
