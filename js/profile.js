import { auth } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { requestTicketApi } from "./ticket-api.js?v=bridge-fix-2";

const nameElement = document.getElementById("profile-name");
const emailElement = document.getElementById("profile-email");
const avatarElement = document.getElementById("profile-avatar");
const ticketsList = document.getElementById("tickets-list");
const logoutButton = document.getElementById("btn-logout");
let loadingUserId = null;

function showEmptyTickets() {
  const empty = document.createElement("div");
  empty.className = "empty-state glass-card";
  const message = document.createElement("p");
  message.textContent = "Belum ada tiket yang tertaut pada akunmu.";
  const link = document.createElement("a");
  link.className = "button button-small";
  link.href = "ticket.html";
  link.textContent = "Lihat tiket";
  empty.append(message, link);
  ticketsList.replaceChildren(empty);
}

function formatPrice(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(amount);
}

function ticketStatusLabel(status) {
  return {
    PAID: "Aktif",
    USED: "Sudah digunakan",
    PENDING: "Menunggu pembayaran",
    EXPIRE: "Kedaluwarsa",
    CANCEL: "Dibatalkan",
    DENY: "Pembayaran ditolak",
    PAYMENT_ERROR: "Checkout gagal",
    REFUNDED: "Pembayaran dikembalikan"
  }[status] || "Status diperiksa";
}

function createTicketCard(ticket, user) {
  const card = document.createElement("article");
  card.className = "owned-ticket glass-card";
  const details = document.createElement("div");
  const badge = document.createElement("span");
  badge.className = ticket.status === "USED" ? "badge used" : "badge";
  badge.textContent = ticketStatusLabel(ticket.status);

  const code = document.createElement("h3");
  code.textContent = ticket.ticketId || ticket.orderId || "Pesanan Lumicentia";
  const name = document.createElement("p");
  name.textContent = `Atas nama: ${ticket.nama || user.displayName || user.email || "Pengunjung"}`;
  const price = document.createElement("p");
  price.textContent = `The Light Pass · ${formatPrice(Number(ticket.amount) || 0)}`;
  details.append(badge, code, name, price);

  if (ticket.ticketId && ["PAID", "USED"].includes(ticket.status)) {
    const qr = document.createElement("div");
    qr.className = "qr-box";
    qr.setAttribute("aria-label", `Kode QR ${ticket.ticketId}`);
    if (typeof QRCode === "undefined") {
      qr.textContent = "QR tidak tersedia";
    } else {
      new QRCode(qr, { text: ticket.ticketId, width: 82, height: 82, correctLevel: QRCode.CorrectLevel.M });
    }
    card.append(details, qr);
  } else {
    card.append(details);
  }

  if (ticket.status === "PENDING") {
    const refresh = document.createElement("button");
    refresh.className = "button button-small button-quiet";
    refresh.type = "button";
    refresh.textContent = "Cek status pembayaran";
    refresh.addEventListener("click", async () => {
      refresh.disabled = true;
      try {
        const updated = await requestTicketApi(user, "refreshOrderStatus", { orderId: ticket.orderId });
        if (updated.status === "PAID" || updated.status === "USED") {
          window.location.reload();
          return;
        }
        badge.textContent = ticketStatusLabel(updated.status);
        refresh.textContent = "Pembayaran masih menunggu";
      } catch (error) {
        refresh.textContent = error.message;
      } finally {
        refresh.disabled = false;
      }
    });
    card.append(refresh);
  }

  if (["FAILED", "SENDING"].includes(ticket.emailStatus) && ticket.ticketId) {
    const resend = document.createElement("button");
    resend.className = "button button-small button-quiet";
    resend.type = "button";
    resend.textContent = "Kirim ulang tiket ke Gmail";
    const emailNotice = document.createElement("p");
    emailNotice.className = "status-message";
    resend.addEventListener("click", async () => {
      resend.disabled = true;
      try {
        await requestTicketApi(user, "resendTicketEmail", { orderId: ticket.orderId });
        ticket.emailStatus = "SENT";
        resend.textContent = "Tiket dikirim ke Gmail";
        emailNotice.textContent = "";
      } catch (error) {
        emailNotice.textContent = error.message;
        emailNotice.classList.add("error");
      } finally {
        resend.disabled = false;
      }
    });
    card.append(resend, emailNotice);
  } else if (ticket.ticketId && ticket.emailStatus !== "SENT") {
    const emailNotice = document.createElement("p");
    emailNotice.className = "status-message";
    emailNotice.textContent = "Email tiket sedang diproses.";
    card.append(emailNotice);
  }
  return card;
}

onAuthStateChanged(auth, async (user) => {
  if (!user || !user.emailVerified || !/^[^\s@]+@gmail\.com$/i.test(user.email || "")) {
    window.location.href = "login.html";
    return;
  }
  if (loadingUserId === user.uid) return;
  loadingUserId = user.uid;

  const displayName = user.displayName || "Pengunjung";
  nameElement.textContent = displayName;
  emailElement.textContent = user.email || "";
  avatarElement.textContent = displayName.trim().charAt(0).toUpperCase() || "✳";

  try {
    const tickets = await requestTicketApi(user, "getMyTickets");
    if (!tickets.length) {
      showEmptyTickets();
      return;
    }
    ticketsList.replaceChildren(...tickets.map((ticket) => createTicketCard(ticket, user)));
  } catch (error) {
    loadingUserId = null;
    const errorMessage = document.createElement("div");
    errorMessage.className = "empty-state glass-card status-message error";
    errorMessage.textContent = `Tiket gagal dimuat: ${error.message}`;
    ticketsList.replaceChildren(errorMessage);
  }
});

logoutButton?.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    logoutButton.disabled = false;
    emailElement.textContent = `Gagal keluar: ${error.message}`;
  }
});
