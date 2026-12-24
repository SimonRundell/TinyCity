<?php
/**
 * POST /api/saves/save.php — requires Authorization: Bearer <token>.
 * Body: { id: number|null, name: string, data: <Game.serialize() shape> }.
 * id null/absent creates a new named save slot ("city"); given, updates
 * that specific slot (must belong to the caller). Recomputes that save's
 * leaderboard entry from its data in the same request (see lib/Score.php)
 * — every cloud save keeps the leaderboard live, no separate submit step.
 * Returns { ok: true, id, score } — callers need the id back for a brand
 * new save, to keep targeting it on every subsequent autosave.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Score.php';
require_once __DIR__ . '/../lib/SaveRepair.php';
require_once __DIR__ . '/../lib/Logger.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit();
}

$payload = Auth::requireUser();
$userId = (int) $payload['sub'];

$body = json_decode(file_get_contents('php://input'), true);
if (!is_array($body) || !is_array($body['data'] ?? null)) {
    http_response_code(422);
    echo json_encode(['error' => 'Expected { id, name, data }.']);
    exit();
}

$saveId = isset($body['id']) && $body['id'] !== null ? (int) $body['id'] : null;
$name = trim($body['name'] ?? 'My City');
if ($name === '') $name = 'My City';
if (mb_strlen($name) > 60) $name = mb_substr($name, 0, 60);

// A stale/corrupted browser session (e.g. one running before a client-side
// fix shipped) could otherwise push the same duplicate-reference corruption
// right back up on every autosave — repair it here too, not just on load.
['save' => $data, 'changed' => $repairChanged, 'removed' => $repairRemoved] = SaveRepair::repair($body['data']);
if ($repairChanged) {
    Logger::log('save.repair', ['userId' => $userId, 'saveId' => $saveId, 'removed' => $repairRemoved]);
}

$db = getDb();
$db->beginTransaction();

try {
    if ($saveId !== null) {
        $update = $db->prepare('UPDATE tc_saves SET data = :data, name = :name WHERE id = :id AND user_id = :user_id');
        $update->execute(['data' => json_encode($data), 'name' => $name, 'id' => $saveId, 'user_id' => $userId]);
        if ($update->rowCount() === 0) {
            $db->rollBack();
            http_response_code(404);
            echo json_encode(['error' => 'Save not found.']);
            exit();
        }
    } else {
        $insert = $db->prepare('INSERT INTO tc_saves (user_id, name, data) VALUES (:user_id, :name, :data)');
        $insert->execute(['user_id' => $userId, 'name' => $name, 'data' => json_encode($data)]);
        $saveId = (int) $db->lastInsertId();
    }
} catch (PDOException $e) {
    $db->rollBack();
    if ($e->getCode() === '23000') {
        http_response_code(409);
        echo json_encode(['error' => "You already have a city named \"{$name}\"."]);
        exit();
    }
    throw $e;
}

$score = Score::compute($data);
$upsertScore = $db->prepare(
    'INSERT INTO tc_leaderboard (save_id, user_id, score, population, cash, tier, avg_happiness)
     VALUES (:save_id, :user_id, :score, :population, :cash, :tier, :avg_happiness)
     ON DUPLICATE KEY UPDATE
       score = VALUES(score), population = VALUES(population), cash = VALUES(cash),
       tier = VALUES(tier), avg_happiness = VALUES(avg_happiness)'
);
$upsertScore->execute([
    'save_id' => $saveId,
    'user_id' => $userId,
    'score' => $score['score'],
    'population' => $score['population'],
    'cash' => $score['cash'],
    'tier' => $score['tier'],
    'avg_happiness' => $score['avgHappiness'],
]);

$db->commit();

Logger::log('save.push', [
    'userId' => $userId,
    'saveId' => $saveId,
    'cash' => $score['cash'],
    'population' => $score['population'],
    'tier' => $score['tier'],
]);

echo json_encode(['ok' => true, 'id' => $saveId, 'score' => $score]);
