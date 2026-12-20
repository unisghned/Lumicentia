import { auth } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { requestTicketApi } from "./ticket-api.js?v=bridge-fix-2";

const previewBox = document.getElementById("ticket-preview");
const buyBox = document.getElementById("ticket-buy-section");
const resultBox = document.getElementById("ticket-result");
const buyerInfo = document.getElementById("buyer-info");
const buyerEmail = document.getElementById("buyer-email");
const btnPay = document.getElementById("btn-pay-ticket");
const ticketStatus = document.getElementById("ticket-status");
const emailStatus = document.getElementById("ticket-email-status");
const resendButton = document.getElementById("btn-resend-ticket");
let currentUser = null;
let currentTicket = null;

function showStatus(message, isError = false) {
  ticketStatus.textContent = message;
  ticketStatus.classList.toggle("error", isError);
}

function formatPrice(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(amount);
}

function showPrice(configuration) {
  const previewPrice = document.getElementById("ticket-preview-price");
  const previewNote = document.getElementById("ticket-preview-price-note");
  const currentPrice = document.getElementById("ticket-current-price");
  const priceNote = document.getElementById("ticket-price-note");

  if (!configuration.checkoutEnabled || !Number.isSafeInteger(configuration.price)) {
    if (previewPrice) previewPrice.textContent = "Belum diumumkan";
    if (previewNote) previewNote.textContent = "Harga resmi akan dibagikan oleh panitia.";
    if (currentPrice) currentPrice.textContent = "Belum diumumkan";
    if (priceNote) priceNote.textContent = "Pembayaran belum dibuka oleh panitia.";
    btnPay.disabled = true;
    btnPay.textContent = "Pembayaran segera dibuka";
    return;
  }

  const formatted = formatPrice(configuration.price);
  if (previewPrice) previewPrice.textContent = formatted;
  if (previewNote) previewNote.textContent = "Harga resmi tiket The Light Pass.";
  if (currentPrice) currentPrice.textContent = formatted;
  if (priceNote) priceNote.textContent = "Harga final dari konfigurasi pembayaran resmi.";
  btnPay.disabled = false;
  btnPay.innerHTML = 'Lanjut ke pembayaran <span aria-hidden="true">→</span>';
}

function renderTicket(ticket) {
  currentTicket = ticket;
  if (!resultBox || !ticket.ticketId || !["PAID", "USED"].includes(ticket.status)) return;

  const qrContainer = document.getElementById("qrcode");
  const ticketCode = document.getElementById("ticket-code-text");
  const title = document.getElementById("ticket-result-title");
  const description = document.getElementById("ticket-result-description");
  qrContainer.replaceChildren();
  ticketCode.textContent = `Kode tiket: ${ticket.ticketId}`;
  title.textContent = ticket.status === "USED" ? "Tiket sudah digunakan" : "Pembayaran terkonfirmasi";
  description.textContent = ticket.status === "USED"
    ? "Tiket ini telah digunakan saat check-in."
    : "QR ini berlaku untuk satu kali check-in. Simpan juga salinannya di profil dan Gmail.";

  if (typeof QRCode === "undefined") {
    emailStatus.textContent = "Pustaka QR belum tersedia. Buka kembali halaman dengan koneksi internet.";
    emailStatus.classList.add("error");
  } else {
    new QRCode(qrContainer, { text: ticket.ticketId, width: 150, height: 150, correctLevel: QRCode.CorrectLevel.M });
    if (ticket.emailStatus === "SENT") {
      emailStatus.textContent = `Tiket juga dikirim ke ${currentUser.email}.`;
      emailStatus.classList.remove("error");
    } else if (ticket.emailStatus === "FAILED") {
      emailStatus.textContent = "QR tersedia di halaman ini, tetapi email belum terkirim. Coba kirim ulang.";
      emailStatus.classList.add("error");
    } else {
      emailStatus.textContent = "Pembayaran tercatat. Pengiriman tiket ke Gmail sedang diproses.";
      emailStatus.classList.remove("error");
    }
  }
  resendButton.classList.toggle("hidden", !["FAILED", "SENDING"].includes(ticket.emailStatus));
  resultBox.classList.remove("hidden");
}

async function loadSnap(clientKey, production) {
  if (window.snap) return;
  const source = production
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = source;
    script.dataset.clientKey = clientKey;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Halaman pembayaran Midtrans gagal dimuat."));
    document.head.append(script);
  });
  if (!window.snap) throw new Error("Komponen pembayaran Midtrans tidak tersedia.");
}

async function waitForPaidOrder(orderId) {
  try {
    const refreshed = await requestTicketApi(currentUser, "refreshOrderStatus", { orderId });
    if (refreshed.status === "PAID" || refreshed.status === "USED") {
      renderTicket(refreshed);
      showStatus("Pembayaran berhasil dikonfirmasi. QR tiket sudah aktif.");
      return true;
    }
    if (["CANCEL", "DENY", "EXPIRE", "PAYMENT_ERROR", "REFUNDED"].includes(refreshed.status)) {
      showStatus("Pembayaran tidak selesai. Kamu dapat mencoba checkout kembali.", true);
      return false;
    }
  } catch (error) {
    showStatus(`Belum dapat menyegarkan pembayaran: ${error.message}`);
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const ticket = await requestTicketApi(currentUser, "getOrderStatus", { orderId });
    if (ticket.status === "PAID" || ticket.status === "USED") {
      renderTicket(ticket);
      showStatus("Pembayaran berhasil dikonfirmasi. QR tiket sudah aktif.");
      return true;
    }
    if (["CANCEL", "DENY", "EXPIRE", "PAYMENT_ERROR", "REFUNDED"].includes(ticket.status)) {
      showStatus("Pembayaran tidak selesai. Kamu dapat mencoba checkout kembali.", true);
      return false;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 5000));
  }
  showStatus("Pembayaran sedang diverifikasi. Tiket akan muncul di Profil setelah status lunas diterima.");
  return false;
}

async function refreshTickets(orderId = "") {
  const tickets = await requestTicketApi(currentUser, "getMyTickets");
  const ticket = orderId
    ? tickets.find((item) => item.orderId === orderId)
    : tickets.find((item) => item.ticketId);
  if (ticket) renderTicket(ticket);
  return tickets;
}

onAuthStateChanged(auth, async (user) => {
  currentUser = user?.emailVerified && /^[^\s@]+@gmail\.com$/i.test(user.email || "") ? user : null;
  if (!currentUser) {
    previewBox?.classList.remove("hidden");
    buyBox?.classList.add("hidden");
    resultBox?.classList.add("hidden");
    return;
  }

  previewBox?.classList.add("hidden");
  buyBox?.classList.remove("hidden");
  buyerInfo.textContent = currentUser.displayName || currentUser.email || "pengunjung";
  buyerEmail.textContent = currentUser.email || "";
  btnPay.disabled = true;
  btnPay.textContent = "Memeriksa pembayaran…";

  try {
    const [configuration, tickets] = await Promise.all([
      requestTicketApi(currentUser, "getTicketConfig"),
      refreshTickets()
    ]);
    showPrice(configuration);

    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get("order_id") ||
      tickets.find((ticket) => ticket.status === "PENDING")?.orderId;
    if (params.get("payment") === "finish" && returnedOrderId) {
      showStatus("Memeriksa status pembayaran…");
      await waitForPaidOrder(returnedOrderId);
    }
  } catch (error) {
    showStatus(error.message, true);
    btnPay.disabled = true;
    btnPay.textContent = "Layanan tiket belum tersedia";
  }
});

btnPay?.addEventListener("click", async () => {
  if (!currentUser) return;
  btnPay.disabled = true;
  showStatus("Menyiapkan checkout aman…");

  try {
    const checkout = await requestTicketApi(currentUser, "createCheckout");
    showStatus("Checkout siap. Mengalihkan ke pembayaran Midtrans…");
    try {
      await loadSnap(checkout.clientKey, checkout.production);
      window.snap.pay(checkout.snapToken, {
        onSuccess: async (result) => {
          showStatus("Pembayaran diterima. Menunggu konfirmasi tiket…");
          await waitForPaidOrder(result.order_id || checkout.orderId);
          btnPay.disabled = false;
        },
        onPending: async (result) => {
          showStatus("Pembayaran masih menunggu. Tiket aktif setelah pembayaran dikonfirmasi.");
          if (result.order_id) await waitForPaidOrder(result.order_id);
          btnPay.disabled = false;
        },
        onError: (result) => {
          showStatus(result?.status_message || "Pembayaran gagal. Coba lagi.", true);
          btnPay.disabled = false;
        },
        onClose: () => {
          showStatus("Checkout ditutup. Jika pembayaran sudah dilakukan, status akan diperbarui otomatis.");
          btnPay.disabled = false;
        }
      });
    } catch (error) {
      if (checkout.redirectUrl) {
        window.location.assign(checkout.redirectUrl);
        return;
      }
      throw error;
    }
  } catch (error) {
    showStatus(error.message, true);
    btnPay.disabled = false;
  }
});

resendButton?.addEventListener("click", async () => {
  if (!currentUser || !currentTicket) return;
  resendButton.disabled = true;
  try {
    await requestTicketApi(currentUser, "resendTicketEmail", { orderId: currentTicket.orderId });
    emailStatus.textContent = `Tiket telah dikirim ulang ke ${currentUser.email}.`;
    emailStatus.classList.remove("error");
    resendButton.classList.add("hidden");
    currentTicket.emailStatus = "SENT";
  } catch (error) {
    emailStatus.textContent = error.message;
    emailStatus.classList.add("error");
  } finally {
    resendButton.disabled = false;
  }
});
