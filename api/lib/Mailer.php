<?php
/**
 * Mailer.php — sends mail via PHPMailer + real SMTP (see api/.config.json's
 * "smtp" block — DreamHost's settings are smtp.dreamhost.com:587, STARTTLS,
 * your full email address as username) when configured, falling back to
 * PHP's mail() otherwise. Every send is also written to the PHP error log —
 * reset link included — so the flow can be tested even when mail can't
 * actually be delivered (e.g. a plain Laragon install with no SMTP set up).
 */

require_once __DIR__ . '/../vendor/autoload.php';
require_once __DIR__ . '/../config.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as PHPMailerException;

class Mailer
{
    public static function send(string $to, string $subject, string $body): bool
    {
        $config = getConfig();
        $smtp = $config['smtp'] ?? null;

        if ($smtp && !empty($smtp['host']) && !empty($smtp['username'])) {
            $sent = self::sendViaSmtp($smtp, $to, $subject, $body);
        } else {
            $from = $config['mailFrom'] ?? 'noreply@tinycity.local';
            $headers = "From: {$from}\r\nContent-Type: text/plain; charset=utf-8";
            $sent = @mail($to, $subject, $body, $headers);
        }

        error_log("[TinyCity mail] to={$to} subject=\"{$subject}\" sent=" . ($sent ? 'yes' : 'no') . "\n{$body}");
        return $sent;
    }

    private static function sendViaSmtp(array $smtp, string $to, string $subject, string $body): bool
    {
        $mail = new PHPMailer(true);
        try {
            $mail->isSMTP();
            $mail->Host = $smtp['host'];
            $mail->Port = $smtp['port'] ?? 587;
            $mail->SMTPAuth = true;
            $mail->Username = $smtp['username'];
            $mail->Password = $smtp['password'] ?? '';
            $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
            $mail->CharSet = PHPMailer::CHARSET_UTF8;

            $mail->setFrom($smtp['username']);
            $mail->addAddress($to);
            $mail->Subject = $subject;
            $mail->Body = $body;
            $mail->isHTML(false);

            return $mail->send();
        } catch (PHPMailerException $e) {
            error_log('[TinyCity mail] PHPMailer error: ' . $mail->ErrorInfo);
            return false;
        }
    }

    public static function sendPasswordReset(string $to, string $resetUrl): bool
    {
        $subject = 'Reset your Tiny City password';
        $body = "Someone (hopefully you) asked to reset your Tiny City password.\n\n"
            . "Open this link within the next hour to choose a new one:\n{$resetUrl}\n\n"
            . "If you didn't ask for this, you can safely ignore this email.";
        return self::send($to, $subject, $body);
    }
}
