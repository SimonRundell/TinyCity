<?php
/**
 * GET /api/saves/load.php?id=123 — requires Authorization: Bearer <token>.
 * Loads one specific save slot belonging to the caller. Self-heals: if the
 * stored save has any stale duplicate tenant-building references (see
 * SaveRepair.php), they're cleaned up here and the cleaned version is
 * written straight back, so a corrupted save can't keep reappearing on
 * every subsequent load.
 * Returns { save, id, name } or 404 if no such save (or it's not yours).
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/SaveRepair.php';

$payload = Auth::requireUser();

$saveId = isset($_GET['id']) ? (int) $_GET['id'] : 0;
if ($saveId <= 0) {
    http_response_code(422);
    echo json_encode(['error' => 'Missing or invalid save id.']);
    exit();
}

$stmt = getDb()->prepare('SELECT id, name, data FROM tc_saves WHERE id = :id AND user_id = :user_id');
$stmt->execute(['id' => $saveId, 'user_id' => $payload['sub']]);
$row = $stmt->fetch();

if (!$row) {
    http_response_code(404);
    echo json_encode(['error' => 'Save not found.']);
    exit();
}

$save = json_decode($row['data'], true);
['save' => $save, 'changed' => $changed] = SaveRepair::repair($save);

if ($changed) {
    $update = getDb()->prepare('UPDATE tc_saves SET data = :data WHERE id = :id');
    $update->execute(['data' => json_encode($save), 'id' => $row['id']]);
}

echo json_encode(['save' => $save, 'id' => (int) $row['id'], 'name' => $row['name']]);
