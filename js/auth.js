import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const registerForm = document.getElementById("register-form");
const loginForm = document.getElementById("login-form");
const statusElement = document.getElementById("auth-status");
const passwordResetButton = document.getElementById("forgot-password");

function showStatus(message, isError = false) {
  if (!statusElement) return;
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
}

function explainAuthError(error) {
  const messages = {
    "auth/email-already-in-use": "Email ini sudah terdaftar. Silakan login.",
    "auth/invalid-email": "Format email tidak valid.",
    "auth/weak-password": "Password terlalu lemah. Gunakan minimal 6 karakter.",
    "auth/user-not-found": "Akun tidak ditemukan. Periksa email atau daftar terlebih dahulu.",
    "auth/wrong-password": "Password tidak sesuai. Coba lagi atau gunakan fitur lupa password.",
    "auth/invalid-credential": "Email atau password tidak sesuai.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba kembali beberapa saat lagi.",
    "auth/network-request-failed": "Koneksi gagal. Periksa internet lalu coba lagi.",
    "auth/operation-not-allowed": "Email/password belum diaktifkan di Firebase Authentication.",
    "auth/invalid-api-key": "Konfigurasi Firebase belum valid. Periksa js/firebase-config.js."
  };
  return messages[error.code] || `Terjadi kendala: ${error.message}`;
}

registerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!registerForm.reportValidity()) return;

  const submitButton = registerForm.querySelector('button[type="submit"]');
  const nama = document.getElementById("reg-nama").value.trim();
  const email = document.getElementById("reg-email").value.trim().toLowerCase();
  const password = document.getElementById("reg-password").value;

  if (nama.length < 2) {
    showStatus("Masukkan nama lengkap (minimal 2 karakter).", true);
    return;
  }
  if (!/^[^\s@]+@gmail\.com$/i.test(email)) {
    showStatus("Gunakan alamat Gmail dengan akhiran @gmail.com.", true);
    return;
  }

  submitButton.disabled = true;
  showStatus("Membuat akun dan mengirim tautan verifikasi…");
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: nama });
    await setDoc(doc(db, "users", credential.user.uid), {
      nama,
      email,
      createdAt: new Date().toISOString()
    });
    await sendEmailVerification(credential.user);
    await signOut(auth);
    showStatus("Akun dibuat. Buka email verifikasi yang kami kirim, lalu login setelah verifikasi.");
    window.setTimeout(() => { window.location.href = "login.html"; }, 1400);
  } catch (error) {
    showStatus(explainAuthError(error), true);
    submitButton.disabled = false;
  }
});

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;

  const submitButton = loginForm.querySelector('button[type="submit"]');
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const password = document.getElementById("login-password").value;
  if (!/^[^\s@]+@gmail\.com$/i.test(email)) {
    showStatus("Gunakan akun Gmail yang terdaftar.", true);
    return;
  }
  submitButton.disabled = true;
  showStatus("Memeriksa akun…");

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    if (!credential.user.emailVerified) {
      await signOut(auth);
      showStatus("Email belum diverifikasi. Buka tautan di inbox atau folder spam sebelum login.", true);
      submitButton.disabled = false;
      return;
    }
    const nextPage = new URLSearchParams(window.location.search).get("next");
    window.location.href = nextPage === "scanner/index.html" ? nextPage : "ticket.html";
  } catch (error) {
    showStatus(explainAuthError(error), true);
    submitButton.disabled = false;
  }
});

passwordResetButton?.addEventListener("click", async () => {
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  if (!/^[^\s@]+@gmail\.com$/i.test(email)) {
    showStatus("Masukkan alamat Gmail pada kolom email terlebih dahulu.", true);
    return;
  }

  passwordResetButton.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email);
    showStatus("Tautan untuk mengatur ulang password telah dikirim. Periksa inbox atau folder spam.");
  } catch (error) {
    showStatus(explainAuthError(error), true);
  } finally {
    passwordResetButton.disabled = false;
  }
});
