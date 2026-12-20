import { auth } from "../js/firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { requestTicketApi } from "../js/ticket-api.js?v=bridge-fix-2";

const statusBox = document.getElementById("scan-status");
let resumeTimer;
let scanner;
let activeUser;

function showStatus(message, isSuccess) {
  statusBox.classList.remove("error");
  statusBox.textContent = message;
  if (!isSuccess) statusBox.classList.add("error");
}

async function validateTicket(decodedText) {
  const ticketId = decodedText.trim();
  if (!/^LMC-[A-Z0-9]{20}$/.test(ticketId)) {
    showStatus("QR tidak dikenali sebagai tiket Lumicentia.", false);
    return;
  }

  try {
    const result = await requestTicketApi(activeUser, "scanTicket", { ticketId });
    if (result.state === "valid") {
      showStatus(`VALID · Selamat datang, ${result.nama}. Tiket telah ditandai digunakan.`, true);
    } else if (result.state === "used") {
      showStatus(`DITOLAK · Tiket atas nama ${result.nama} sudah pernah digunakan.`, false);
    } else if (result.state === "unpaid") {
      showStatus("Tiket belum dibayar dan belum dapat digunakan.", false);
    } else if (result.state === "missing") {
      showStatus("Tiket tidak ditemukan di spreadsheet.", false);
    } else {
      showStatus("QR tidak dikenali sebagai tiket Lumicentia.", false);
    }
  } catch (error) {
    showStatus(`Pemeriksaan gagal: ${error.message}`, false);
  }
}

function startScanner() {
  if (scanner) return;
  if (typeof Html5QrcodeScanner === "undefined") {
    showStatus("Library pemindai gagal dimuat. Periksa koneksi internet.", false);
    return;
  }
  scanner = new Html5QrcodeScanner("reader", { fps: 8, qrbox: { width: 240, height: 240 }, aspectRatio: 1 });
  scanner.render(async (decodedText) => {
    await scanner.pause(true);
    await validateTicket(decodedText);
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => scanner.resume(), 3000);
  }, () => {});
}

onAuthStateChanged(auth, async (user) => {
  activeUser = user;
  if (!user || !user.emailVerified) {
    showStatus("Login dengan akun panitia yang terverifikasi untuk membuka scanner.", false);
    return;
  }

  try {
    await requestTicketApi(user, "checkScannerAccess");
    showStatus("Akses panitia aktif. Arahkan kamera ke QR tiket.", true);
    startScanner();
  } catch (error) {
    showStatus(error.message, false);
  }
});
