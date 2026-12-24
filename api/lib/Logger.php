<?php
/**
 * Logger.php — tiny file-based logger for diagnosing economy bugs (coin
 * bubbles vanishing in pairs, duplicate tenant references, etc.) without
 * standing up a full logging stack. Appends one JSON line per event to
 * api/logs/transactions-YYYY-MM-DD.log, split per day so a long-running
 * city never grows one unbounded file. Logging must never break the
 * request it's attached to, so every failure here is swallowed.
 */

class Logger
{
    private static function dir(): string
    {
        $dir = __DIR__ . '/../logs';
        if (!is_dir($dir)) @mkdir($dir, 0775, true);
        return $dir;
    }

    /**
     * @param string $event short dotted event name, e.g. 'rent.collect', 'save.repair'
     * @param array $context arbitrary JSON-serialisable detail
     */
    public static function log(string $event, array $context = []): void
    {
        try {
            $line = json_encode(['ts' => date('c'), 'event' => $event] + $context, JSON_UNESCAPED_SLASHES) . "\n";
            $file = self::dir() . '/transactions-' . date('Y-m-d') . '.log';
            file_put_contents($file, $line, FILE_APPEND | LOCK_EX);
        } catch (\Throwable $e) {
            // Never let a logging failure fail the request it's attached to.
        }
    }
}
