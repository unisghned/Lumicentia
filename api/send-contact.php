<?php
header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store");
header("X-Content-Type-Options: nosniff");
header("X-Frame-Options: DENY");
header("Referrer-Policy: no-referrer");
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'");

function respond($statusCode, $payload) {
    http_response_code($statusCode);
    echo json_encode($payload);
    exit;
}

if (($_SERVER["REQUEST_METHOD"] ?? "") !== "POST") {
    header("Allow: POST");
    respond(405, ["status" => "error", "message" => "Metode permintaan tidak diizinkan."]);
}

$contentType = strtolower(trim(explode(";", $_SERVER["CONTENT_TYPE"] ?? "")[0]));
if ($contentType !== "application/json") {
    respond(415, ["status" => "error", "message" => "Format pesan tidak didukung."]);
}

if ((int)($_SERVER["CONTENT_LENGTH"] ?? 0) > 16384) {
    respond(413, ["status" => "error", "message" => "Pesan terlalu besar."]);
}

$payload = json_decode(file_get_contents("php://input"), true);
if (!is_array($payload)) {
    respond(400, ["status" => "error", "message" => "Data pesan tidak valid."]);
}

if (!empty($payload["website"])) {
    respond(400, ["status" => "error", "message" => "Form tidak valid."]);
}

if (!isset($payload["name"], $payload["email"], $payload["message"])
    || !is_string($payload["name"])
    || !is_string($payload["email"])
    || !is_string($payload["message"])) {
    respond(400, ["status" => "error", "message" => "Lengkapi nama, email, dan pesan."]);
}

$name = trim(preg_replace("/[\\r\\n\\x00]+/", " ", strip_tags($payload["name"])));
$email = trim($payload["email"]);
$message = trim(str_replace(chr(0), "", strip_tags($payload["message"])));

if ($name === "" || strlen($name) > 320 || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)
    || $message === "" || strlen($message) > 12000) {
    respond(422, ["status" => "error", "message" => "Periksa kembali nama, email, dan panjang pesan."]);
}

$mailFrom = getenv("LUMICENTIA_MAIL_FROM");
if (!$mailFrom || !filter_var($mailFrom, FILTER_VALIDATE_EMAIL)) {
    respond(503, ["status" => "error", "message" => "Alamat pengirim email belum dikonfigurasi di server."]);
}
if (!function_exists("mail")) {
    respond(503, ["status" => "error", "message" => "Layanan email belum tersedia di server."]);
}

$safeEmail = preg_replace("/[\\r\\n]+/", "", $email);
$subject = "Pesan website Lumicentia";
$body = "Pesan baru dari website Lumicentia\n\n"
    . "Nama: " . $name . "\n"
    . "Email: " . $safeEmail . "\n\n"
    . $message . "\n";
$headers = "From: Lumicentia <" . $mailFrom . ">\r\n"
    . "Reply-To: " . $safeEmail . "\r\n"
    . "Content-Type: text/plain; charset=UTF-8";

if (!mail("lumicentia.event@gmail.com", $subject, $body, $headers)) {
    respond(503, ["status" => "error", "message" => "Pesan belum dapat dikirim. Coba lagi nanti."]);
}

respond(200, ["status" => "success", "message" => "Pesan diteruskan ke panitia."]);
?>
