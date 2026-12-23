<?php
/**
 * cors.php — shared CORS handling, included first by every endpoint.
 * Reflects the request's Origin back verbatim only when it's localhost on
 * any port, so Vite's dev server (any port) is accepted; in production the
 * frontend and this API are served same-origin, so no CORS header is needed
 * there at all. Always sets the JSON content type and answers OPTIONS
 * preflight requests directly.
 */

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#i', $origin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Authorization, Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}
