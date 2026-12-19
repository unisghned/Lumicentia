import { auth, db } from "../js/firebase-config.js";
import { getIdTokenResult, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const statusBox = document.getElementById("scan-status");
let resumeTimer;

function showStatus(message, isSuccess) {
  statusBox.classList.remove("error");
  statusBox.textContent = message;
  if (!isSuccess) statusBox.classList.add("error");
}

async function validateTicket(decodedText) {
  const ticketId = decodedText.trim();
  if (!/^LMC-[A-Z0-9]{8,12}$/.test(ticketId)) {
    showStatus("QR tidak dikenali sebagai tiket Lumicentia.", false);
    return;
  }

  const ticketRef = doc(db, "tickets", ticketId);
  try {
    const result = await runTransaction(db, async (transaction) => {
      const ticketSnapshot = await transaction.get(ticketRef);
      if (!ticketSnapshot.exists()) return { state: "missing" };

      const ticket = ticketSnapshot.data();
      if (ticket.used) return { state: "used", nama: ticket.nama || "Pengunjung" };

      transaction.update(ticketRef, { used: true, scannedAt: new Date().toISOString() });
      return { state: "valid", nama: ticket.nama || "Pengunjung" };
    });

    if (result.state === "valid") {
      showStatus(`VALID · Selamat datang, ${result.nama}. Tiket telah ditandai digunakan.`, true);
    } else if (result.state === "used") {
      showStatus(`DITOLAK · Tiket atas nama ${result.nama} sudah pernah digunakan.`, false);
    } else {
      showStatus("Tiket tidak ditemukan.", false);
    }
  } catch (error) {
    showStatus(`Pemeriksaan gagal: ${error.message}`, false);
  }
}

function startScanner() {
  if (typeof Html5QrcodeScanner === "undefined") {
    showStatus("Library pemindai gagal dimuat. Periksa koneksi internet.", false);
    return;
  }
  const scanner = new Html5QrcodeScanner("reader", { fps: 8, qrbox: { width: 240, height: 240 }, aspectRatio: 1 });
  scanner.render(async (decodedText) => {
    await scanner.pause(true);
    await validateTicket(decodedText);
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => scanner.resume(), 3000);
  }, () => {});
}

onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified) {
    showStatus("Login dengan akun panitia yang terverifikasi untuk membuka scanner.", false);
    return;
  }

  try {
    const token = await getIdTokenResult(user, true);
    if (token.claims.panitia !== true) {
      showStatus("Akses ditolak. Akun ini tidak memiliki izin panitia.", false);
      return;
    }
    showStatus("Akses panitia aktif. Arahkan kamera ke QR tiket.", true);
    startScanner();
  } catch (error) {
    showStatus(`Tidak dapat memeriksa akses panitia: ${error.message}`, false);
  }
});
