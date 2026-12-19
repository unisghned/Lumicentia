import { auth } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const menuToggle = document.querySelector(".nav-toggle");
const navMenu = document.querySelector(".nav-menu");

menuToggle?.addEventListener("click", () => {
  const isOpen = navMenu?.classList.toggle("is-open") ?? false;
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Tutup menu" : "Buka menu");
  menuToggle.textContent = isOpen ? "×" : "☰";
});

navMenu?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navMenu.classList.remove("is-open");
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Buka menu");
    if (menuToggle) menuToggle.textContent = "☰";
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navMenu?.classList.contains("is-open")) {
    navMenu.classList.remove("is-open");
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Buka menu");
    if (menuToggle) menuToggle.textContent = "☰";
    menuToggle?.focus();
  }
});

document.querySelectorAll("[data-current-year]").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

const navAuthContainer = document.getElementById("nav-auth-container");
if (navAuthContainer) {
  onAuthStateChanged(auth, (user) => {
    if (user?.emailVerified && /^[^\s@]+@gmail\.com$/i.test(user.email || "")) {
      navAuthContainer.innerHTML = '<a class="button button-small nav-cta" href="profile.html">Profil saya</a>';
    } else {
      navAuthContainer.innerHTML = '<a class="button button-small nav-cta" href="login.html">Masuk / Daftar</a>';
    }
  });
}

const contactForm = document.getElementById("contact-form");
contactForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!contactForm.reportValidity()) return;

  const status = document.getElementById("contact-status");
  const submitButton = contactForm.querySelector('button[type="submit"]');
  const formData = new FormData(contactForm);
  status.classList.remove("is-error");
  status.textContent = "Mengirim pesan ke panitia...";
  submitButton.disabled = true;

  try {
    const response = await fetch("api/send-contact.php", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        name: String(formData.get("name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        message: String(formData.get("message") || "").trim(),
        website: String(formData.get("website") || "").trim()
      })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.status !== "success") {
      throw new Error(result?.message || "Pesan belum terkirim. Coba lagi beberapa saat.");
    }
    status.textContent = "Pesan berhasil diteruskan ke Gmail panitia. Terima kasih!";
    contactForm.reset();
  } catch (error) {
    status.classList.add("is-error");
    status.textContent = error instanceof Error ? error.message : "Layanan email belum dapat dihubungi.";
  } finally {
    submitButton.disabled = false;
  }
});

const pageRoot = /\/scanner\/(?:index\.html)?$/i.test(window.location.pathname) ? "../" : "";
const tools = document.createElement("div");
tools.className = "floating-tools";
tools.setAttribute("aria-label", "Kontrol halaman");

const audioButton = document.createElement("button");
audioButton.className = "floating-control ambience-button";
audioButton.type = "button";
audioButton.textContent = "♫";
audioButton.setAttribute("aria-label", "Putar suasana laut");
audioButton.setAttribute("aria-pressed", "false");
audioButton.title = "Suasana laut";

const topButton = document.createElement("button");
topButton.className = "floating-control to-top-button";
topButton.type = "button";
topButton.textContent = "↑";
topButton.setAttribute("aria-label", "Kembali ke atas");
topButton.setAttribute("aria-hidden", "true");
topButton.tabIndex = -1;

const audioStatus = document.createElement("span");
audioStatus.className = "visually-hidden";
audioStatus.setAttribute("role", "status");
audioStatus.setAttribute("aria-live", "polite");

tools.append(audioButton, topButton, audioStatus);
document.body.append(tools);

topButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

function updateScrollControls() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const depth = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  document.documentElement.style.setProperty("--ocean-depth", depth.toFixed(3));
  const showTop = window.scrollY > 420;
  topButton.classList.toggle("is-visible", showTop);
  topButton.setAttribute("aria-hidden", String(!showTop));
  topButton.tabIndex = showTop ? 0 : -1;
}

window.addEventListener("scroll", updateScrollControls, { passive: true });
window.addEventListener("resize", updateScrollControls, { passive: true });
updateScrollControls();

const menu = document.createElement("div");
menu.className = "site-context-menu";
menu.setAttribute("role", "menu");
menu.setAttribute("aria-label", "Menu cepat Lumicentia");
const menuFeedback = document.createElement("span");
menuFeedback.className = "context-menu-feedback";
menuFeedback.setAttribute("role", "status");
menuFeedback.setAttribute("aria-live", "polite");

const menuItems = [
  {
    label: "Kembali",
    action: () => {
      try {
        if (document.referrer && new URL(document.referrer).origin === window.location.origin) {
          window.history.back();
        } else {
          window.location.href = `${pageRoot}index.html`;
        }
      } catch {
        window.location.href = `${pageRoot}index.html`;
      }
    }
  },
  { label: "Muat ulang", action: () => window.location.reload() },
  { label: "Kembali ke atas", action: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
  { label: "Home", action: () => { window.location.href = `${pageRoot}index.html`; } },
  { label: "Ticket", action: () => { window.location.href = `${pageRoot}ticket.html`; } },
  {
    label: "Salin alamat halaman",
    action: async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        menuFeedback.textContent = "Alamat halaman disalin.";
      } catch {
        menuFeedback.textContent = "Clipboard tidak tersedia di browser ini.";
      }
    },
    keepOpen: true
  }
];

menuItems.forEach((item) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("role", "menuitem");
  button.textContent = item.label;
  button.addEventListener("click", () => {
    if (!item.keepOpen) closeContextMenu();
    item.action();
  });
  menu.append(button);
});
menu.append(menuFeedback);
document.body.append(menu);

function closeContextMenu() {
  menu.classList.remove("is-open");
  menuFeedback.textContent = "";
}

function openContextMenu(x, y) {
  menu.classList.add("is-open");
  const left = Math.min(x, window.innerWidth - menu.offsetWidth - 8);
  const top = Math.min(y, window.innerHeight - menu.offsetHeight - 8);
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.top = `${Math.max(8, top)}px`;
  menu.querySelector("button")?.focus();
}

function isEditableTarget(target) {
  return target instanceof Element
    && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

document.addEventListener("contextmenu", (event) => {
  if (isEditableTarget(event.target)) return;
  event.preventDefault();
  openContextMenu(event.clientX, event.clientY);
});

document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) closeContextMenu();
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const devToolsShortcut = event.key === "F12"
    || ((event.ctrlKey || event.metaKey) && event.shiftKey && ["i", "j", "c", "k"].includes(key))
    || ((event.ctrlKey || event.metaKey) && key === "u")
    || (event.metaKey && event.altKey && ["i", "j", "c"].includes(key));
  if (devToolsShortcut) event.preventDefault();

  if (event.shiftKey && event.key === "F10") {
    event.preventDefault();
    const activeElement = document.activeElement;
    const bounds = activeElement instanceof HTMLElement ? activeElement.getBoundingClientRect() : null;
    openContextMenu(bounds?.left ?? 12, bounds?.bottom ?? 12);
  }

  if (event.key === "Escape") closeContextMenu();
  if (!menu.classList.contains("is-open")) return;

  const menuButtons = Array.from(menu.querySelectorAll("button"));
  const currentIndex = menuButtons.indexOf(document.activeElement);
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (currentIndex + direction + menuButtons.length) % menuButtons.length;
    menuButtons[nextIndex].focus();
  }
  if (event.key === "Home") menuButtons[0]?.focus();
  if (event.key === "End") menuButtons[menuButtons.length - 1]?.focus();
});

let audioContext = null;
let ambienceGain = null;
let ambiencePlaying = false;

function createAmbience() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("Audio Web tidak didukung browser ini.");

  audioContext = new AudioContextClass();
  ambienceGain = audioContext.createGain();
  ambienceGain.gain.value = 0;
  ambienceGain.connect(audioContext.destination);

  [130.81, 164.81, 196].forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const voiceGain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    voiceGain.gain.value = [0.34, 0.22, 0.16][index];
    oscillator.connect(voiceGain);
    voiceGain.connect(ambienceGain);
    oscillator.start();
  });
}

audioButton.addEventListener("click", async () => {
  try {
    if (!audioContext) createAmbience();
    await audioContext.resume();
    ambiencePlaying = !ambiencePlaying;
    ambienceGain.gain.setTargetAtTime(ambiencePlaying ? 0.035 : 0, audioContext.currentTime, 0.8);
    audioButton.setAttribute("aria-pressed", String(ambiencePlaying));
    audioButton.setAttribute("aria-label", ambiencePlaying ? "Matikan suasana laut" : "Putar suasana laut");
    audioStatus.textContent = ambiencePlaying ? "Suasana laut diputar." : "Suasana laut dijeda.";
  } catch (error) {
    audioStatus.textContent = error.message || "Suasana laut tidak dapat diputar.";
  }
});

document.addEventListener("visibilitychange", async () => {
  if (!audioContext || !ambiencePlaying) return;
  try {
    if (document.hidden) await audioContext.suspend();
    else await audioContext.resume();
  } catch (error) {
    audioStatus.textContent = error.message || "Status audio tidak dapat diperbarui.";
  }
});
