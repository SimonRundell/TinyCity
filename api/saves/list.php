<?php
/**
 * GET /api/saves/list.php — requires Authorization: Bearer <token>.
 * Returns { saves: [{ id, name, updatedAt, score, population, cash, tier,
 * avgHappiness }] }, most recently updated first. Each account can have any
 * number of named save slots ("cities"); this is the list shown when
 * choosing one to load.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/Auth.php';

$payload = Auth::requireUser();

$stmt = getDb()->prepare(
    'SELECT s.id, s.name, s.updated_at, l.score, l.population, l.cash, l.tier, l.avg_happiness
     FROM tc_saves s
     LEFT JOIN tc_leaderboard l ON l.save_id = s.id
     WHERE s.user_id = :user_id
     ORDER BY s.updated_at DESC'
);
$stmt->execute(['user_id' => $payload['sub']]);
$rows = $stmt->fetchAll();

$saves = array_map(function ($row) {
    return [
        'id' => (int) $row['id'],
        'name' => $row['name'],
        'updatedAt' => $row['updated_at'],
        'score' => $row['score'] !== null ? (int) $row['score'] : null,
        'population' => $row['population'] !== null ? (int) $row['population'] : null,
        'cash' => $row['cash'] !== null ? (int) $row['cash'] : null,
        'tier' => $row['tier'] !== null ? (int) $row['tier'] : null,
        'avgHappiness' => $row['avg_happiness'] !== null ? (int) $row['avg_happiness'] : null,
    ];
}, $rows);

echo json_encode(['saves' => $saves]);
