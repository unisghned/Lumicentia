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

function firebaseRequest($url, $payload, $idToken = null) {
    $headers = ["Content-Type: application/json"];
    if ($idToken !== null) {
        $headers[] = "Authorization: Bearer " . $idToken;
    }

    $handle = curl_init($url);
    curl_setopt_array($handle, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 10
    ]);
    $body = curl_exec($handle);
    $status = curl_getinfo($handle, CURLINFO_HTTP_CODE);
    $error = curl_error($handle);
    curl_close($handle);

    if ($body === false) {
        return [$status, null, $error];
    }
    return [$status, json_decode($body, true), null];
}

function firebaseGet($url, $idToken) {
    $handle = curl_init($url);
    curl_setopt_array($handle, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ["Authorization: Bearer " . $idToken],
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 10
    ]);
    $body = curl_exec($handle);
    $status = curl_getinfo($handle, CURLINFO_HTTP_CODE);
    $error = curl_error($handle);
    curl_close($handle);

    if ($body === false) {
        return [$status, null, $error];
    }
    return [$status, json_decode($body, true), null];
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, ["status" => "error", "message" => "Gunakan metode POST."]);
}

$contentType = strtolower(trim(explode(";", $_SERVER["CONTENT_TYPE"] ?? "")[0]));
if ($contentType !== "application/json") {
    respond(415, ["status" => "error", "message" => "Gunakan format JSON."]);
}

if (!function_exists("curl_init")) {
    respond(503, ["status" => "error", "message" => "Ekstensi cURL PHP belum tersedia."]);
}

$apiKey = getenv("FIREBASE_WEB_API_KEY");
$projectId = getenv("FIREBASE_PROJECT_ID");
if (!$apiKey || !$projectId) {
    respond(503, ["status" => "error", "message" => "Konfigurasi Firebase API server belum lengkap."]);
}

$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    respond(400, ["status" => "error", "message" => "Format data tidak valid."]);
}

$email = trim($data["email"] ?? "");
$nama = trim(strip_tags($data["nama"] ?? "Pengunjung"));
$ticketId = trim($data["ticketId"] ?? "");
$headers = function_exists("getallheaders") ? getallheaders() : [];
$authorization = $_SERVER["HTTP_AUTHORIZATION"] ?? "";
if ($authorization === "") {
    foreach ($headers as $headerName => $headerValue) {
        if (strcasecmp($headerName, "Authorization") === 0) {
            $authorization = $headerValue;
            break;
        }
    }
}

if (!preg_match("/^Bearer\\s+([A-Za-z0-9._-]+)$/", $authorization, $tokenMatch)) {
    respond(401, ["status" => "error", "message" => "Login diperlukan untuk mengirim tiket."]);
}
$idToken = $tokenMatch[1];
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match("/@gmail\\.com$/i", $email)) {
    respond(400, ["status" => "error", "message" => "Alamat Gmail tidak valid."]);
}
if ($nama === "" || strlen($nama) > 160 || !preg_match("/^LMC-[A-Z0-9]{8,12}$/", $ticketId)) {
    respond(400, ["status" => "error", "message" => "Data tiket tidak valid."]);
}

$lookupUrl = "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" . rawurlencode($apiKey);
[$authStatus, $authResult, $authError] = firebaseRequest($lookupUrl, ["idToken" => $idToken]);
if ($authError !== null) {
    respond(503, ["status" => "error", "message" => "Tidak dapat memverifikasi akun saat ini."]);
}
if ($authStatus !== 200 || !is_array($authResult) || empty($authResult["users"][0]["emailVerified"]) ||
    strcasecmp($authResult["users"][0]["email"] ?? "", $email) !== 0) {
    respond(401, ["status" => "error", "message" => "Akun Gmail terverifikasi yang sesuai diperlukan."]);
}
$account = $authResult["users"][0];

$ticketUrl = "https://firestore.googleapis.com/v1/projects/" . rawurlencode($projectId)
    . "/databases/(default)/documents/tickets/" . rawurlencode($ticketId);
[$ticketStatus, $ticketResult, $ticketError] = firebaseGet($ticketUrl, $idToken);
if ($ticketError !== null) {
    respond(503, ["status" => "error", "message" => "Tidak dapat memeriksa tiket saat ini."]);
}
if ($ticketStatus !== 200) {
    respond(404, ["status" => "error", "message" => "Tiket tidak ditemukan pada akun ini."]);
}
$fields = $ticketResult["fields"] ?? [];
$ticketOwner = $fields["uid"]["stringValue"] ?? "";
$ticketEmail = $fields["email"]["stringValue"] ?? "";
$ticketDemo = $fields["demo"]["booleanValue"] ?? false;
if ($ticketOwner !== ($account["localId"] ?? "") || strcasecmp($ticketEmail, $email) !== 0 || !$ticketDemo) {
    respond(403, ["status" => "error", "message" => "Akses ke tiket ini tidak diizinkan."]);
}

$safeName = preg_replace("/[\\r\\n]+/", " ", $nama);
$subject = "E-Ticket Lumicentia - Kode: " . $ticketId;
$message = "Halo " . $safeName . ",\n\n"
    . "Tiket demo Lumicentia kamu telah dibuat.\n"
    . "Kode tiket: " . $ticketId . "\n\n"
    . "Simpan tiket ini dan tunjukkan QR dari profilmu saat check-in.\n"
    . "Informasi transaksi dan tanggal acara akan diumumkan panitia.\n\n"
    . "Panitia Lumicentia Kelas 12";
$mailFrom = getenv("LUMICENTIA_MAIL_FROM") ?: "no-reply@lumicentia.sch.id";
if (!filter_var($mailFrom, FILTER_VALIDATE_EMAIL)) {
    respond(503, ["status" => "error", "message" => "Alamat pengirim email belum dikonfigurasi."]);
}
$mailHeaders = "From: Lumicentia <" . $mailFrom . ">\r\n"
    . "Content-Type: text/plain; charset=UTF-8";

if (!mail($email, $subject, $message, $mailHeaders)) {
    respond(503, ["status" => "error", "message" => "Layanan email belum tersedia."]);
}

respond(200, ["status" => "success", "ticketId" => $ticketId]);
?>
