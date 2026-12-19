const TICKET_HEADERS = [
  "orderId",
  "ticketId",
  "uid",
  "email",
  "nama",
  "ticketType",
  "amount",
  "status",
  "createdAt",
  "paidAt",
  "usedAt",
  "scannedBy",
  "emailStatus",
  "emailUpdatedAt",
  "midtransTransactionId"
];

function doGet() {
  const template = HtmlService.createTemplateFromFile("Bridge");
  template.allowedOrigins = getAllowedOrigins_();
  return template.evaluate()
    .setTitle("Lumicentia Ticket Bridge")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(event) {
  const notification = JSON.parse(event.postData.contents);
  const result = handleMidtransNotification_(notification);
  return jsonOutput_({ status: "success", result: result });
}

function setupLumicentiaSheet() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty("SPREADSHEET_ID");
  let spreadsheet;
  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create("Lumicentia Ticket Records");
    spreadsheetId = spreadsheet.getId();
    properties.setProperty("SPREADSHEET_ID", spreadsheetId);
  }

  let sheet = spreadsheet.getSheetByName("Tickets");
  if (!sheet) sheet = spreadsheet.insertSheet("Tickets");
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, TICKET_HEADERS.length).setValues([TICKET_HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, TICKET_HEADERS.length).setFontWeight("bold");
  } else {
    const existingHeaders = sheet.getRange(1, 1, 1, TICKET_HEADERS.length).getValues()[0];
    if (TICKET_HEADERS.some(function (header, index) { return existingHeaders[index] !== header; })) {
      throw new Error("Tab Tickets sudah ada tetapi header-nya berbeda. Jangan timpa data yang ada.");
    }
  }

  Logger.log("Spreadsheet siap: " + spreadsheet.getUrl());
  return spreadsheet.getUrl();
}

function handleClientRequest(action, payload) {
  try {
    if (!payload || typeof payload.idToken !== "string") {
      throw new Error("Sesi login tidak valid. Silakan login kembali.");
    }
    const user = verifyFirebaseUser_(payload.idToken);
    let result;

    switch (action) {
      case "getTicketConfig":
        result = getTicketConfig_();
        break;
      case "checkScannerAccess":
        requirePanitia_(user);
        result = { allowed: true };
        break;
      case "createCheckout":
        result = createCheckout_(user);
        break;
      case "getMyTickets":
        result = getMyTickets_(user);
        break;
      case "getOrderStatus":
        result = getOrderStatus_(user, payload.orderId);
        break;
      case "refreshOrderStatus":
        result = refreshOrderStatus_(user, payload.orderId);
        break;
      case "resendTicketEmail":
        result = resendTicketEmail_(user, payload.orderId);
        break;
      case "scanTicket":
        result = scanTicket_(user, payload.ticketId);
        break;
      default:
        throw new Error("Permintaan tidak dikenali.");
    }
    return { ok: true, result: result };
  } catch (error) {
    console.error("Ticket request failed.", error);
    return { ok: false, error: publicError_(error) };
  }
}

function getTicketConfig_() {
  const properties = PropertiesService.getScriptProperties();
  const rawPrice = properties.getProperty("TICKET_PRICE_IDR") || "";
  const price = /^[1-9]\d*$/.test(rawPrice) ? Number(rawPrice) : NaN;
  const clientKey = properties.getProperty("MIDTRANS_CLIENT_KEY") || "";
  const serverKey = properties.getProperty("MIDTRANS_SERVER_KEY") || "";
  const mode = properties.getProperty("MIDTRANS_MODE") || "";
  const ready = Number.isSafeInteger(price) && price > 0 && !!clientKey && !!serverKey &&
    (mode === "sandbox" || mode === "production");
  return {
    checkoutEnabled: ready,
    price: ready ? price : null,
    clientKey: ready ? clientKey : "",
    production: mode === "production"
  };
}

function createCheckout_(user) {
  const configuration = getTicketConfig_();
  if (!configuration.checkoutEnabled) {
    throw new Error("Pembayaran belum dikonfigurasi. Panitia perlu mengatur harga dan kunci Midtrans.");
  }

  const orderId = "LMC-" + Utilities.getUuid().replace(/-/g, "").substring(0, 20).toUpperCase();
  const createdAt = new Date();
  const sheet = getTicketSheet_();
  const lock = LockService.getScriptLock();
  let rowNumber;
  lock.waitLock(10000);
  try {
    rowNumber = sheet.getLastRow() + 1;
    sheet.getRange(rowNumber, 1, 1, TICKET_HEADERS.length).setValues([[
      orderId,
      "",
      user.uid,
      user.email,
      user.nama,
      "The Light Pass",
      configuration.price,
      "PENDING",
      createdAt,
      "",
      "",
      "",
      "NOT_SENT",
      "",
      ""
    ]]);
  } finally {
    lock.releaseLock();
  }

  try {
    const response = createMidtransTransaction_(orderId, user, configuration.price);
    return {
      orderId: orderId,
      snapToken: response.token,
      redirectUrl: response.redirect_url,
      price: configuration.price,
      clientKey: configuration.clientKey,
      production: configuration.production
    };
  } catch (error) {
    updateOrder_(orderId, { status: "PAYMENT_ERROR" });
    throw error;
  }
}

function createMidtransTransaction_(orderId, user, amount) {
  const properties = PropertiesService.getScriptProperties();
  const serverKey = properties.getProperty("MIDTRANS_SERVER_KEY");
  const production = properties.getProperty("MIDTRANS_MODE") === "production";
  const baseUrl = production
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";
  const payload = {
    transaction_details: {
      order_id: orderId,
      gross_amount: amount
    },
    item_details: [{
      id: "LMC-LIGHT-PASS",
      price: amount,
      quantity: 1,
      name: "The Light Pass Lumicentia"
    }],
    customer_details: {
      first_name: user.nama || "Pengunjung",
      email: user.email
    },
    callbacks: {
      finish: "https://unisghned.github.io/Lumicentia/ticket.html?payment=finish"
    }
  };
  const response = UrlFetchApp.fetch(baseUrl + "/snap/v1/transactions", {
    method: "post",
    contentType: "application/json",
    headers: {
      Authorization: "Basic " + Utilities.base64Encode(serverKey + ":")
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  const body = JSON.parse(response.getContentText() || "{}");
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300 || !body.token) {
    console.error("Midtrans checkout request failed.", body);
    throw new Error("Midtrans belum dapat membuat pembayaran. Periksa konfigurasi sandbox.");
  }
  return body;
}

function getMyTickets_(user) {
  const rows = getTicketRows_();
  return rows.filter(function (row) {
    return row.uid === user.uid;
  }).map(publicTicketRow_).reverse();
}

function getOrderStatus_(user, orderId) {
  if (typeof orderId !== "string" || !/^LMC-[A-Z0-9]{20}$/.test(orderId)) {
    throw new Error("Nomor pesanan tidak valid.");
  }
  const row = findTicketRow_(orderId);
  if (!row || row.uid !== user.uid) throw new Error("Pesanan tidak ditemukan.");
  return publicTicketRow_(row);
}

function refreshOrderStatus_(user, orderId) {
  if (typeof orderId !== "string" || !/^LMC-[A-Z0-9]{20}$/.test(orderId)) {
    throw new Error("Nomor pesanan tidak valid.");
  }
  const row = findTicketRow_(orderId);
  if (!row || row.uid !== user.uid) throw new Error("Pesanan tidak ditemukan.");
  if (row.status !== "PENDING") return publicTicketRow_(row);

  const serverKey = PropertiesService.getScriptProperties().getProperty("MIDTRANS_SERVER_KEY");
  if (!serverKey) throw new Error("Konfigurasi Midtrans belum lengkap.");
  const status = getMidtransStatus_(orderId, serverKey);
  if (Math.round(Number(status.gross_amount)) !== Number(row.amount)) {
    throw new Error("Nominal pembayaran tidak sesuai dengan pesanan.");
  }
  applyMidtransStatus_(orderId, status);
  return publicTicketRow_(findTicketRow_(orderId));
}

function resendTicketEmail_(user, orderId) {
  if (typeof orderId !== "string" || !/^LMC-[A-Z0-9]{20}$/.test(orderId)) {
    throw new Error("Nomor pesanan tidak valid.");
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let ticket;
  try {
    const sheet = getTicketSheet_();
    const row = findTicketRow_(orderId);
    if (!row || row.uid !== user.uid) throw new Error("Tiket tidak ditemukan pada akun ini.");
    if (row.status !== "PAID" && row.status !== "USED") {
      throw new Error("Email tiket hanya tersedia setelah pembayaran terkonfirmasi.");
    }
    if (row.emailStatus === "SENT") return { sent: true };
    if (row.emailStatus === "SENDING" && !isEmailRetryDue_(row.emailUpdatedAt)) {
      throw new Error("Email tiket sedang diproses. Coba lagi sebentar.");
    }
    sheet.getRange(row.rowNumber, TICKET_HEADERS.indexOf("emailStatus") + 1).setValue("SENDING");
    sheet.getRange(row.rowNumber, TICKET_HEADERS.indexOf("emailUpdatedAt") + 1).setValue(new Date());
    ticket = row;
  } finally {
    lock.releaseLock();
  }

  try {
    sendTicketEmail_(ticket);
    updateOrder_(orderId, { emailStatus: "SENT" });
    return { sent: true };
  } catch (error) {
    updateOrder_(orderId, { emailStatus: "FAILED" });
    throw new Error("Email tiket gagal dikirim. Coba lagi atau hubungi panitia.");
  }
}

function scanTicket_(user, ticketId) {
  requirePanitia_(user);
  if (typeof ticketId !== "string" || !/^LMC-[A-Z0-9]{20}$/.test(ticketId)) {
    return { state: "invalid" };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getTicketSheet_();
    const rows = sheet.getDataRange().getValues();
    const ticketColumn = TICKET_HEADERS.indexOf("ticketId");
    const rowIndex = rows.findIndex(function (row, index) {
      return index > 0 && row[ticketColumn] === ticketId;
    });
    if (rowIndex < 0) return { state: "missing" };

    const rowNumber = rowIndex + 1;
    const ticket = rowToObject_(rows[rowIndex]);
    if (ticket.status === "USED") return { state: "used", nama: ticket.nama };
    if (ticket.status !== "PAID") return { state: "unpaid", nama: ticket.nama };

    sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("status") + 1).setValue("USED");
    sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("usedAt") + 1).setValue(new Date());
    sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("scannedBy") + 1).setValue(user.email);
    return { state: "valid", nama: ticket.nama };
  } finally {
    lock.releaseLock();
  }
}

function requirePanitia_(user) {
  const allowedEmails = (PropertiesService.getScriptProperties().getProperty("PANITIA_EMAILS") || "")
    .split(",")
    .map(function (email) { return email.trim().toLowerCase(); })
    .filter(Boolean);
  if (!allowedEmails.length || allowedEmails.indexOf(user.email.toLowerCase()) === -1) {
    throw new Error("Akses scanner ditolak. Email ini belum terdaftar sebagai panitia.");
  }
}

function handleMidtransNotification_(notification) {
  if (!notification || typeof notification.order_id !== "string") {
    throw new Error("Notifikasi pembayaran tidak valid.");
  }
  const serverKey = PropertiesService.getScriptProperties().getProperty("MIDTRANS_SERVER_KEY");
  if (!serverKey || !verifyMidtransSignature_(notification, serverKey)) {
    throw new Error("Tanda tangan notifikasi pembayaran tidak valid.");
  }

  const status = getMidtransStatus_(notification.order_id, serverKey);
  applyMidtransStatus_(notification.order_id, status);
  return { orderId: notification.order_id };
}

function applyMidtransStatus_(orderId, status) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let ticket;
  let shouldSendEmail = false;
  try {
    const sheet = getTicketSheet_();
    const row = findTicketRow_(orderId);
    if (!row) throw new Error("Pesanan tidak ditemukan di spreadsheet.");
    if (status.order_id !== orderId || status.currency !== "IDR" ||
        Math.round(Number(status.gross_amount)) !== Number(row.amount)) {
      throw new Error("Nominal pembayaran tidak sesuai dengan pesanan.");
    }

    const rowNumber = row.rowNumber;
    const paymentStatus = status.transaction_status;
    if (paymentStatus === "settlement" ||
        (paymentStatus === "capture" && status.fraud_status === "accept")) {
      if (row.status !== "USED") {
        const newTicketId = row.ticketId || createTicketId_();
        sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("ticketId") + 1).setValue(newTicketId);
        sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("status") + 1).setValue("PAID");
        if (!row.paidAt) {
          sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("paidAt") + 1).setValue(new Date());
        }
        sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("midtransTransactionId") + 1)
          .setValue(status.transaction_id || "");
        ticket = Object.assign({}, row, {
          ticketId: newTicketId,
          status: "PAID",
          paidAt: row.paidAt || new Date()
        });
        if (row.emailStatus !== "SENT" &&
            (row.emailStatus !== "SENDING" || isEmailRetryDue_(row.emailUpdatedAt))) {
          sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("emailStatus") + 1).setValue("SENDING");
          sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("emailUpdatedAt") + 1).setValue(new Date());
          shouldSendEmail = true;
        }
      }
    } else if (["expire", "cancel", "deny"].indexOf(paymentStatus) !== -1 &&
               row.status !== "PAID" && row.status !== "USED") {
      sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("status") + 1)
        .setValue(paymentStatus.toUpperCase());
    } else if (["refund", "partial_refund", "chargeback"].indexOf(paymentStatus) !== -1 &&
               row.status !== "USED") {
      sheet.getRange(rowNumber, TICKET_HEADERS.indexOf("status") + 1).setValue("REFUNDED");
    }
  } finally {
    lock.releaseLock();
  }

  if (shouldSendEmail && ticket) {
    try {
      sendTicketEmail_(ticket);
      updateOrder_(orderId, { emailStatus: "SENT" });
    } catch (error) {
      updateOrder_(orderId, { emailStatus: "FAILED" });
      throw new Error("Pembayaran tercatat, tetapi email tiket gagal dikirim.");
    }
  }
}

function getMidtransStatus_(orderId, serverKey) {
  const production = PropertiesService.getScriptProperties().getProperty("MIDTRANS_MODE") === "production";
  const baseUrl = production
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
  const response = UrlFetchApp.fetch(baseUrl + "/v2/" + encodeURIComponent(orderId) + "/status", {
    method: "get",
    headers: {
      Authorization: "Basic " + Utilities.base64Encode(serverKey + ":")
    },
    muteHttpExceptions: true
  });
  const body = JSON.parse(response.getContentText() || "{}");
  if (response.getResponseCode() !== 200 || body.order_id !== orderId || body.currency !== "IDR") {
    console.error("Could not verify Midtrans transaction status.", body);
    throw new Error("Status pembayaran tidak dapat diverifikasi.");
  }
  return body;
}

function verifyMidtransSignature_(notification, serverKey) {
  const input = String(notification.order_id) +
    String(notification.status_code) +
    String(notification.gross_amount) +
    serverKey;
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_512,
    input,
    Utilities.Charset.UTF_8
  );
  const signature = bytes.map(function (byte) {
    return ("0" + ((byte + 256) % 256).toString(16)).slice(-2);
  }).join("");
  return constantTimeEqual_(signature, String(notification.signature_key || ""));
}

function sendTicketEmail_(ticket) {
  const qrUrl = "https://quickchart.io/qr?size=260&margin=2&text=" +
    encodeURIComponent(ticket.ticketId);
  const qrResponse = UrlFetchApp.fetch(qrUrl, { muteHttpExceptions: true });
  if (qrResponse.getResponseCode() !== 200) {
    throw new Error("Gambar QR tidak dapat dibuat.");
  }
  const qrImage = qrResponse.getBlob().setName(ticket.ticketId + ".png");
  const name = escapeHtml_(ticket.nama || "Pengunjung");
  const ticketId = escapeHtml_(ticket.ticketId);
  MailApp.sendEmail({
    to: ticket.email,
    subject: "E-Ticket Lumicentia · " + ticketId,
    body: "Halo " + (ticket.nama || "Pengunjung") + ", tiket Lumicentia sudah aktif. Kode tiket: " + ticket.ticketId,
    htmlBody:
      '<div style="font-family:Arial,sans-serif;color:#10243b;max-width:560px;margin:auto">' +
      '<h2 style="color:#087d91">Tiket Lumicentia kamu sudah aktif!</h2>' +
      '<p>Halo ' + name + ', pembayaranmu telah dikonfirmasi.</p>' +
      '<p><strong>The Light Pass</strong></p>' +
      '<p>Kode tiket: <strong>' + ticketId + '</strong></p>' +
      '<p>Tunjukkan QR ini saat check-in. Kode hanya berlaku untuk satu kali pemindaian.</p>' +
      '<p><img src="cid:ticketQr" alt="QR tiket Lumicentia" width="220" height="220"></p>' +
      '<p>Simpan email ini sampai acara selesai.</p></div>',
    inlineImages: { ticketQr: qrImage },
    name: "Lumicentia"
  });
}

function verifyFirebaseUser_(idToken) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("FIREBASE_WEB_API_KEY");
  if (!apiKey) throw new Error("Konfigurasi Firebase belum lengkap di Script Properties.");
  const response = UrlFetchApp.fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey),
    {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true
    }
  );
  const body = JSON.parse(response.getContentText() || "{}");
  const account = body.users && body.users[0];
  if (response.getResponseCode() !== 200 || !account ||
      account.disabled === true || account.emailVerified !== true ||
      !/^[^\s@]+@gmail\.com$/i.test(account.email || "")) {
    throw new Error("Login Gmail terverifikasi diperlukan. Silakan login kembali.");
  }
  return {
    uid: account.localId,
    email: account.email.toLowerCase(),
    nama: account.displayName || account.email.split("@")[0]
  };
}

function getTicketRows_() {
  const sheet = getTicketSheet_();
  const rows = sheet.getDataRange().getValues();
  return rows.slice(1).map(function (values, index) {
    const row = rowToObject_(values);
    row.rowNumber = index + 2;
    return row;
  }).filter(function (row) { return row.orderId; });
}

function findTicketRow_(orderId) {
  const rows = getTicketRows_();
  return rows.find(function (row) { return row.orderId === orderId; }) || null;
}

function updateOrder_(orderId, updates) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getTicketSheet_();
    const row = findTicketRow_(orderId);
    if (!row) throw new Error("Pesanan tidak ditemukan di spreadsheet.");
    Object.keys(updates).forEach(function (key) {
      const column = TICKET_HEADERS.indexOf(key);
      if (column !== -1) sheet.getRange(row.rowNumber, column + 1).setValue(updates[key]);
    });
  } finally {
    lock.releaseLock();
  }
}

function isEmailRetryDue_(value) {
  if (!(value instanceof Date)) return true;
  return Date.now() - value.getTime() >= 5 * 60 * 1000;
}

function getTicketSheet_() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) throw new Error("Spreadsheet belum dibuat. Jalankan setupLumicentiaSheet().");
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName("Tickets");
  if (!sheet) throw new Error("Tab Tickets tidak ditemukan. Jalankan setupLumicentiaSheet().");
  if (sheet.getLastRow() === 0) {
    throw new Error("Tab Tickets belum memiliki header. Jalankan setupLumicentiaSheet().");
  }
  const headers = sheet.getRange(1, 1, 1, TICKET_HEADERS.length).getValues()[0];
  if (TICKET_HEADERS.some(function (header, index) { return headers[index] !== header; })) {
    throw new Error("Header tab Tickets tidak sesuai dengan backend. Periksa tab tanpa mengubah datanya.");
  }
  return sheet;
}

function rowToObject_(row) {
  const ticket = {};
  TICKET_HEADERS.forEach(function (header, index) {
    ticket[header] = row[index];
  });
  return ticket;
}

function publicTicketRow_(row) {
  return {
    orderId: row.orderId,
    ticketId: row.ticketId,
    nama: row.nama,
    ticketType: row.ticketType,
    amount: row.amount,
    status: row.status,
    createdAt: dateToIso_(row.createdAt),
    paidAt: dateToIso_(row.paidAt),
    usedAt: dateToIso_(row.usedAt),
    emailStatus: row.emailStatus
  };
}

function dateToIso_(value) {
  return value instanceof Date ? value.toISOString() : "";
}

function createTicketId_() {
  return "LMC-" + Utilities.getUuid().replace(/-/g, "").substring(0, 20).toUpperCase();
}

function constantTimeEqual_(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

function getAllowedOrigins_() {
  const value = PropertiesService.getScriptProperties().getProperty("WEB_ORIGINS") || "";
  const origins = value.split(",").map(function (origin) { return origin.trim(); }).filter(Boolean);
  if (!origins.length) {
    return [
      "https://unisghned.github.io",
      "http://localhost:8765",
      "http://127.0.0.1:8765"
    ];
  }
  return origins;
}

function escapeHtml_(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[character];
  });
}

function publicError_(error) {
  const message = error && error.message ? error.message : "Permintaan gagal diproses.";
  if (/not found|quota|authorization|service invoked/i.test(message)) {
    return "Layanan tiket sementara tidak tersedia. Coba lagi atau hubungi panitia.";
  }
  return message;
}

function jsonOutput_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
