<?php
/**
 * db.php — PDO/MySQL connection, built from api/.config.json's "db" block.
 */

require_once __DIR__ . '/config.php';

/** @return PDO a shared PDO connection for this request */
function getDb(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $db = getConfig()['db'] ?? [];
    $host = $db['host'] ?? '127.0.0.1';
    $port = $db['port'] ?? 3306;
    $name = $db['name'] ?? '';
    $user = $db['user'] ?? 'root';
    $password = $db['password'] ?? '';

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
    try {
        $pdo = new PDO($dsn, $user, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Database connection failed. Check api/.config.json and that the schema from api/sql/schema.sql has been applied.']);
        exit();
    }

    return $pdo;
}
