import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const previewBox = document.getElementById("ticket-preview");
const buyBox = document.getElementById("ticket-buy-section");
const resultBox = document.getElementById("ticket-result");
const buyerInfo = document.getElementById("buyer-info");
const buyerEmail = document.getElementById("buyer-email");
const btnPay = document.getElementById("btn-pay-ticket");
const ticketStatus = document.getElementById("ticket-status");
const emailStatus = document.getElementById("ticket-email-status");
let currentUser = null;

function createTicketCode() {
  const suffix = window.crypto?.getRandomValues
    ? Array.from(window.crypto.getRandomValues(new Uint8Array(5)), (value) => value.toString(16).padStart(2, "0")).join("").toUpperCase()
    : Math.random().toString(36).slice(2, 12).toUpperCase();
  return `LMC-${suffix}`;
}

onAuthStateChanged(auth, (user) => {
  currentUser = user?.emailVerified && /^[^\s@]+@gmail\.com$/i.test(user.email || "") ? user : null;
  if (currentUser) {
    previewBox?.classList.add("hidden");
    buyBox?.classList.remove("hidden");
    if (buyerInfo) buyerInfo.textContent = currentUser.displayName || currentUser.email || "pengunjung";
    if (buyerEmail) buyerEmail.textContent = currentUser.email || "";
  } else {
    previewBox?.classList.remove("hidden");
    buyBox?.classList.add("hidden");
    resultBox?.classList.add("hidden");
  }
});

btnPay?.addEventListener("click", async () => {
  if (!currentUser || !ticketStatus || !resultBox || !buyBox) return;

  btnPay.disabled = true;
  ticketStatus.classList.remove("error");
  ticketStatus.textContent = "Menerbitkan tiket demo…";
  const ticketId = createTicketCode();

  try {
    await setDoc(doc(db, "tickets", ticketId), {
      ticketId,
      uid: currentUser.uid,
      nama: currentUser.displayName || "Pengunjung",
      email: currentUser.email,
      used: false,
      demo: true,
      purchasedAt: new Date().toISOString()
    });

    buyBox.classList.add("hidden");
    resultBox.classList.remove("hidden");
    const qrContainer = document.getElementById("qrcode");
    const ticketCode = document.getElementById("ticket-code-text");
    qrContainer.replaceChildren();
    ticketCode.textContent = `Kode tiket: ${ticketId}`;
    if (typeof QRCode === "undefined") {
      emailStatus.textContent = "Tiket tersimpan, tetapi pustaka QR tidak tersedia. Muat ulang halaman atau periksa koneksi.";
      emailStatus.classList.add("error");
      return;
    }
    new QRCode(qrContainer, { text: ticketId, width: 150, height: 150, correctLevel: QRCode.CorrectLevel.M });

    emailStatus.textContent = "Mengirim konfirmasi ke Gmail…";
    try {
      const idToken = await currentUser.getIdToken();
      const response = await fetch("api/send-ticket.php", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
        body: JSON.stringify({ email: currentUser.email, nama: currentUser.displayName || "Pengunjung", ticketId })
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success") {
        throw new Error(result.message || "Layanan email belum siap.");
      }
      emailStatus.textContent = `Konfirmasi demo telah dikirim ke ${currentUser.email}.`;
      emailStatus.classList.remove("error");
    } catch (error) {
      emailStatus.textContent = `Tiket tersimpan, tetapi email belum terkirim: ${error.message}`;
      emailStatus.classList.add("error");
    }
  } catch (error) {
    ticketStatus.textContent = `Tiket tidak dapat dibuat: ${error.message}`;
    ticketStatus.classList.add("error");
    btnPay.disabled = false;
  }
});
