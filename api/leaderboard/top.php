<?php
/**
 * GET /api/leaderboard/top.php?limit=20 — public, no auth required.
 * Returns { entries: [{ displayName, cityName, score, population, cash, tier, avgHappiness, achievedAt }] }
 * ordered by score descending. One row per save ("city"), not per account —
 * the same player can appear more than once with different cities.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../db.php';

$limit = (int) ($_GET['limit'] ?? 20);
$limit = max(1, min(100, $limit));

$stmt = getDb()->prepare(
    'SELECT u.display_name, s.name AS city_name, l.score, l.population, l.cash, l.tier, l.avg_happiness, l.achieved_at
     FROM tc_leaderboard l
     JOIN tc_users u ON u.id = l.user_id
     JOIN tc_saves s ON s.id = l.save_id
     ORDER BY l.score DESC
     LIMIT :limit'
);
$stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
$stmt->execute();
$rows = $stmt->fetchAll();

$entries = array_map(function ($row) {
    return [
        'displayName' => $row['display_name'],
        'cityName' => $row['city_name'],
        'score' => (int) $row['score'],
        'population' => (int) $row['population'],
        'cash' => (int) $row['cash'],
        'tier' => (int) $row['tier'],
        'avgHappiness' => (int) $row['avg_happiness'],
        'achievedAt' => $row['achieved_at'],
    ];
}, $rows);

echo json_encode(['entries' => $entries]);
