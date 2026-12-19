<?php
header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store");
header("X-Content-Type-Options: nosniff");
http_response_code(410);
echo json_encode([
    "status" => "error",
    "message" => "Endpoint tiket lama sudah dihentikan. Gunakan layanan Apps Script."
]);
