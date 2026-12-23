<?php
/**
 * config.php — loads api/.config.json once per request. Never exposed to
 * the browser (see .htaccess); copy .config.json.example to .config.json
 * and fill in real values to get started.
 */

/** @return array the parsed contents of api/.config.json */
function getConfig(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }

    $path = __DIR__ . '/.config.json';
    if (!file_exists($path)) {
        http_response_code(500);
        echo json_encode(['error' => 'Missing api/.config.json — copy .config.json.example and fill in your database credentials.']);
        exit();
    }

    $config = json_decode(file_get_contents($path), true);
    if (!is_array($config)) {
        http_response_code(500);
        echo json_encode(['error' => 'api/.config.json is not valid JSON.']);
        exit();
    }

    return $config;
}
