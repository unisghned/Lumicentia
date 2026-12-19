import { auth } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  getRedirectResult,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const registerForm = document.getElementById("register-form");
const loginForm = document.getElementById("login-form");
const statusElement = document.getElementById("auth-status");
const continueLoginLink = document.getElementById("auth-continue-login");
const passwordResetButton = document.getElementById("forgot-password");
const resendVerificationButton = document.getElementById("resend-verification");
const googleButtons = [...document.querySelectorAll("[data-google-auth]")];
const isLoopbackAlias = ["127.0.0.1", "[::1]"].includes(window.location.hostname);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

if (isLoopbackAlias) {
  const localhostUrl = new URL(window.location.href);
  localhostUrl.hostname = "localhost";
  window.location.replace(localhostUrl.href);
}

function showStatus(message, isError = false, isSuccess = false) {
  if (!statusElement) return;
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
  statusElement.classList.toggle("success", isSuccess);
}

function explainAuthError(error) {
  const messages = {
    "auth/account-exists-with-different-credential": "Email ini sudah memakai metode login lain. Masuk dengan metode yang lama terlebih dahulu.",
    "auth/email-already-in-use": "Email ini sudah terdaftar. Login atau kirim ulang verifikasi.",
    "auth/invalid-email": "Format email tidak valid.",
    "auth/weak-password": "Password terlalu lemah. Gunakan minimal 6 karakter.",
    "auth/user-not-found": "Akun tidak ditemukan. Periksa email atau daftar terlebih dahulu.",
    "auth/wrong-password": "Password tidak sesuai. Coba lagi atau gunakan fitur lupa password.",
    "auth/invalid-credential": "Email atau password tidak sesuai.",
    "auth/user-disabled": "Akun ini dinonaktifkan. Hubungi panitia.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba kembali beberapa saat lagi.",
    "auth/network-request-failed": "Koneksi gagal. Periksa internet lalu coba lagi.",
    "auth/operation-not-allowed": "Metode masuk belum aktif. Aktifkan Email/Password atau Google di Firebase Console > Authentication > Sign-in method.",
    "auth/unauthorized-domain": "Domain website belum diizinkan. Tambahkan domain ini di Firebase Console > Authentication > Settings > Authorized domains.",
    "auth/invalid-api-key": "Konfigurasi Firebase belum valid. Periksa js/firebase-config.js dan pembatasan API key.",
    "auth/invalid-oauth-client-id": "Konfigurasi Google OAuth belum valid. Periksa provider Google di Firebase Console.",
    "auth/popup-closed-by-user": "Jendela Google ditutup sebelum proses login selesai.",
    "auth/popup-blocked": "Popup Google diblokir oleh browser. Izinkan popup lalu coba lagi.",
    "auth/web-storage-unsupported": "Browser memblokir penyimpanan yang diperlukan untuk login. Coba browser lain atau mode normal."
  };
  if (messages[error?.code]) return messages[error.code];
  return `Autentikasi gagal (${error?.code || "unknown"}): ${error?.message || "Terjadi kesalahan tidak dikenal."}`;
}

function isGmailAddress(email) {
  return /^[^\s@]+@gmail\.com$/i.test(email || "");
}

const loginEmailInput = document.getElementById("login-email");
const loginQuery = new URLSearchParams(window.location.search);
const emailFromLink = loginQuery.get("email") || "";
if (loginEmailInput && isGmailAddress(emailFromLink)) {
  loginEmailInput.value = emailFromLink;
}
if (loginEmailInput && loginQuery.get("verified") === "1") {
  showStatus("Jika kamu sudah mengeklik tautan verifikasi, masuk dengan password akunmu. Jika masih belum terverifikasi, gunakan tombol kirim ulang.", false);
}

function getNextPage() {
  const nextPage = new URLSearchParams(window.location.search).get("next");
  return nextPage === "scanner/index.html" ? nextPage : "ticket.html";
}

async function finishAuthentication(user) {
  showStatus("Memeriksa status verifikasi email…");
  await reload(user);

  if (!isGmailAddress(user.email)) {
    showStatus("Gunakan akun Gmail (@gmail.com) untuk melanjutkan.", true);
    await signOut(auth);
    return;
  }
  if (!user.emailVerified) {
    showStatus("Email belum diverifikasi. Buka tautan verifikasi di inbox atau folder spam.", true);
    await signOut(auth);
    return;
  }

  showStatus("Login berhasil. Membuka akunmu…", false, true);
  window.setTimeout(() => { window.location.assign(getNextPage()); }, 350);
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
  if (!isGmailAddress(email)) {
    showStatus("Gunakan alamat Gmail dengan akhiran @gmail.com.", true);
    return;
  }

  submitButton.disabled = true;
  showStatus("Membuat akun dan mengirim tautan verifikasi…");
  const registrationWaitTimer = window.setTimeout(() => {
    showStatus("Permintaan masih diproses Firebase. Tunggu sebentar dan pastikan koneksi internet stabil.");
  }, 10000);
  let accountCreated = false;
  let verificationSent = false;
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    accountCreated = true;
    await sendEmailVerification(credential.user);
    verificationSent = true;

    let nameSaved = true;
    try {
      await updateProfile(credential.user, { displayName: nama });
    } catch (profileError) {
      nameSaved = false;
      console.error("Nama akun dibuat, tetapi belum tersimpan ke Firebase Authentication.", profileError);
    }

    await signOut(auth);
    const verificationMessage = nameSaved
      ? `Email verifikasi sudah dikirim ke ${email}. Buka Inbox/Spam, klik tautannya, lalu kembali dan pilih “Saya sudah verifikasi, lanjut login”.`
      : `Email verifikasi sudah dikirim ke ${email}. Nama profil belum tersimpan, tetapi akun tetap dapat dipakai setelah verifikasi.`;
    showStatus(verificationMessage, false, true);
    registerForm.classList.add("is-complete");
    if (continueLoginLink) {
      continueLoginLink.href = `login.html?email=${encodeURIComponent(email)}&verified=1`;
      continueLoginLink.classList.remove("hidden");
    }
  } catch (error) {
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (signOutError) {
        showStatus(`Akun dibuat, tetapi sesi belum dapat ditutup: ${explainAuthError(signOutError)}`, true);
        return;
      }
    }
    showStatus(accountCreated
      ? verificationSent
        ? `Akun dibuat dan email verifikasi terkirim, tetapi proses akhir gagal: ${explainAuthError(error)}`
        : `Akun sudah dibuat, tetapi email verifikasi belum terkirim: ${explainAuthError(error)} Masuk lalu pilih “Kirim ulang verifikasi”.`
      : explainAuthError(error),
    true);
  } finally {
    window.clearTimeout(registrationWaitTimer);
    submitButton.disabled = false;
  }
});

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;

  const submitButton = loginForm.querySelector('button[type="submit"]');
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const password = document.getElementById("login-password").value;
  if (!isGmailAddress(email)) {
    showStatus("Gunakan akun Gmail yang terdaftar.", true);
    return;
  }
  submitButton.disabled = true;
  showStatus("Memeriksa akun…");
  const loginWaitTimer = window.setTimeout(() => {
    showStatus("Firebase belum merespons. Periksa koneksi internet dan pengaturan Email/Password serta Authorized domains di Firebase Console.");
  }, 10000);

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    await finishAuthentication(credential.user);
  } catch (error) {
    showStatus(explainAuthError(error), true);
  } finally {
    window.clearTimeout(loginWaitTimer);
    submitButton.disabled = false;
  }
});

googleButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    googleButtons.forEach((googleButton) => { googleButton.disabled = true; });
    showStatus("Menghubungkan akun Google…");
    const waitingMessage = window.setTimeout(() => {
      showStatus("Login Google masih menunggu. Selesaikan di jendela Google yang terbuka; jika tidak muncul, izinkan popup untuk situs ini.", false);
    }, 8000);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      await finishAuthentication(credential.user);
    } catch (error) {
      if (error.code === "auth/popup-blocked") {
        showStatus("Popup diblokir. Mencoba login Google melalui pengalihan halaman…");
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectError) {
          showStatus(explainAuthError(redirectError), true);
        }
      } else {
        showStatus(explainAuthError(error), true);
      }
    } finally {
      window.clearTimeout(waitingMessage);
      googleButtons.forEach((googleButton) => { googleButton.disabled = false; });
    }
  });
});

if (!isLoopbackAlias) {
  getRedirectResult(auth)
    .then((result) => {
      if (result) return finishAuthentication(result.user);
      return undefined;
    })
    .catch((error) => showStatus(explainAuthError(error), true));
}

passwordResetButton?.addEventListener("click", async () => {
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  if (!isGmailAddress(email)) {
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

resendVerificationButton?.addEventListener("click", async () => {
  const email = document.getElementById("login-email").value.trim().toLowerCase();
  const password = document.getElementById("login-password").value;
  if (!isGmailAddress(email) || !password) {
    showStatus("Masukkan Gmail dan password akun yang belum diverifikasi terlebih dahulu.", true);
    return;
  }

  resendVerificationButton.disabled = true;
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    await reload(credential.user);
    if (credential.user.emailVerified) {
      showStatus("Email akun ini sudah diverifikasi. Silakan tekan Masuk.", false, true);
    } else {
      await sendEmailVerification(credential.user);
      showStatus(`Tautan verifikasi baru sudah dikirim ke ${email}. Periksa Inbox atau folder Spam.`, false, true);
    }
  } catch (error) {
    showStatus(explainAuthError(error), true);
  } finally {
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (error) {
        showStatus(`Gagal menutup sesi sementara: ${explainAuthError(error)}`, true);
      }
    }
    resendVerificationButton.disabled = false;
  }
});
