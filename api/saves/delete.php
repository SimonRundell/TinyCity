<?php
/**
 * POST /api/saves/delete.php — requires Authorization: Bearer <token>.
 * Body: { id: number }. Deletes one save slot belonging to the caller;
 * its leaderboard entry goes with it (ON DELETE CASCADE via save_id).
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/Auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit();
}

$payload = Auth::requireUser();

$body = json_decode(file_get_contents('php://input'), true);
$saveId = isset($body['id']) ? (int) $body['id'] : 0;
if ($saveId <= 0) {
    http_response_code(422);
    echo json_encode(['error' => 'Missing or invalid save id.']);
    exit();
}

$stmt = getDb()->prepare('DELETE FROM tc_saves WHERE id = :id AND user_id = :user_id');
$stmt->execute(['id' => $saveId, 'user_id' => $payload['sub']]);

if ($stmt->rowCount() === 0) {
    http_response_code(404);
    echo json_encode(['error' => 'Save not found.']);
    exit();
}

echo json_encode(['ok' => true]);
