import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const nameElement = document.getElementById("profile-name");
const emailElement = document.getElementById("profile-email");
const avatarElement = document.getElementById("profile-avatar");
const ticketsList = document.getElementById("tickets-list");
const logoutButton = document.getElementById("btn-logout");
let loadingUserId = null;

function showEmptyTickets() {
  const empty = document.createElement("div");
  empty.className = "empty-state glass-card";
  empty.innerHTML = '<p>Belum ada tiket yang tertaut pada akunmu.</p><a class="button button-small" href="ticket.html">Lihat tiket</a>';
  ticketsList.replaceChildren(empty);
}

function createTicketCard(ticket) {
  const card = document.createElement("article");
  card.className = "owned-ticket glass-card";
  const details = document.createElement("div");
  const badge = document.createElement("span");
  badge.className = ticket.used ? "badge used" : "badge";
  badge.textContent = ticket.used ? "Sudah digunakan" : "Aktif · demo";

  const code = document.createElement("h3");
  code.textContent = ticket.ticketId || "Tiket Lumicentia";
  const name = document.createElement("p");
  name.textContent = `Atas nama: ${ticket.nama || "Pengunjung"}`;
  details.append(badge, code, name);

  const qr = document.createElement("div");
  qr.className = "qr-box";
  qr.setAttribute("aria-label", `Kode QR ${ticket.ticketId || "tiket"}`);
  if (typeof QRCode === "undefined") {
    qr.textContent = "QR tidak tersedia";
  } else {
    new QRCode(qr, { text: ticket.ticketId, width: 82, height: 82, correctLevel: QRCode.CorrectLevel.M });
  }
  card.append(details, qr);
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
    const ticketQuery = query(collection(db, "tickets"), where("uid", "==", user.uid));
    const snapshot = await getDocs(ticketQuery);
    if (snapshot.empty) {
      showEmptyTickets();
      return;
    }

    const cards = snapshot.docs.map((ticketDocument) => createTicketCard(ticketDocument.data()));
    ticketsList.replaceChildren(...cards);
  } catch (error) {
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
