<?php
/**
 * POST /api/events/log.php — requires Authorization: Bearer <token>.
 * Body: { event: string, context?: object }. Appends one line to
 * api/logs/transactions-<date>.log via lib/Logger.php, so economy bugs
 * (two coin bubbles vanishing on a single click, duplicate tenants, etc.)
 * can be inspected after the fact instead of only guessed at from reading
 * the code. Fire-and-forget from the client — always returns ok so a
 * logging hiccup never surfaces as a gameplay error.
 */

require_once __DIR__ . '/../cors.php';
require_once __DIR__ . '/../lib/Auth.php';
require_once __DIR__ . '/../lib/Logger.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed.']);
    exit();
}

$payload = Auth::requireUser();
$userId = (int) $payload['sub'];

$body = json_decode(file_get_contents('php://input'), true);
if (!is_array($body) || !is_string($body['event'] ?? null)) {
    http_response_code(422);
    echo json_encode(['error' => 'Expected { event, context }.']);
    exit();
}

$event = mb_substr($body['event'], 0, 60);
$context = is_array($body['context'] ?? null) ? $body['context'] : [];

Logger::log($event, ['userId' => $userId] + $context);

echo json_encode(['ok' => true]);
