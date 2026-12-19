import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  getRedirectResult,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const registerForm = document.getElementById("register-form");
const loginForm = document.getElementById("login-form");
const statusElement = document.getElementById("auth-status");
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

function showStatus(message, isError = false) {
  if (!statusElement) return;
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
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

function getNextPage() {
  const nextPage = new URLSearchParams(window.location.search).get("next");
  return nextPage === "scanner/index.html" ? nextPage : "ticket.html";
}

async function saveUserProfile(user, preferredName = "") {
  const email = user.email || "";
  const nama = (preferredName || user.displayName || email.split("@")[0]).trim();
  if (!user.displayName && nama) {
    await updateProfile(user, { displayName: nama });
  }

  const userDocument = doc(db, "users", user.uid);
  const existingProfile = await getDoc(userDocument);
  if (!existingProfile.exists()) {
    await setDoc(userDocument, {
      nama,
      email,
      createdAt: new Date().toISOString()
    });
  }
}

async function finishAuthentication(user) {
  if (!isGmailAddress(user.email)) {
    await signOut(auth);
    showStatus("Gunakan akun Gmail (@gmail.com) untuk melanjutkan.", true);
    return;
  }
  if (!user.emailVerified) {
    await signOut(auth);
    showStatus("Email belum diverifikasi. Buka tautan verifikasi di inbox atau folder spam.", true);
    return;
  }

  let profileError = null;
  try {
    await saveUserProfile(user);
  } catch (error) {
    profileError = error;
    console.error("Profil Firebase belum dapat disinkronkan.", error);
  }
  if (profileError) {
    showStatus("Login berhasil, tetapi profil belum tersimpan ke Firestore. Tiket tetap dapat dibuka.", true);
  } else {
    showStatus("Login berhasil. Membuka akunmu…");
  }
  window.setTimeout(() => { window.location.assign(getNextPage()); }, profileError ? 1200 : 350);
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
  let accountCreated = false;
  let verificationSent = false;
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    accountCreated = true;
    await sendEmailVerification(credential.user);
    verificationSent = true;

    let profileSaved = true;
    try {
      await updateProfile(credential.user, { displayName: nama });
    } catch (profileError) {
      profileSaved = false;
      console.error("Nama akun dibuat, tetapi belum tersimpan ke Firebase Authentication.", profileError);
    }
    try {
      await setDoc(doc(db, "users", credential.user.uid), {
        nama,
        email,
        createdAt: new Date().toISOString()
      });
    } catch (profileError) {
      profileSaved = false;
      console.error("Akun dibuat, tetapi profil belum tersimpan ke Firestore.", profileError);
    }

    await signOut(auth);
    showStatus(profileSaved
      ? "Akun dibuat. Buka email verifikasi, lalu login setelah email dikonfirmasi."
      : "Akun dan email verifikasi berhasil dibuat, tetapi profil belum tersimpan ke Firestore. Kamu tetap dapat login setelah verifikasi.",
    !profileSaved);
    window.setTimeout(() => { window.location.href = "login.html"; }, 1800);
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

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    if (!credential.user.emailVerified) {
      await signOut(auth);
      showStatus("Email belum diverifikasi. Buka tautan di inbox atau folder spam, atau kirim ulang dari halaman ini.", true);
      return;
    }
    await finishAuthentication(credential.user);
  } catch (error) {
    showStatus(explainAuthError(error), true);
  } finally {
    submitButton.disabled = false;
  }
});

googleButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    googleButtons.forEach((googleButton) => { googleButton.disabled = true; });
    showStatus("Menghubungkan akun Google…");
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
    if (credential.user.emailVerified) {
      showStatus("Email akun ini sudah diverifikasi. Silakan tekan Masuk.");
    } else {
      await sendEmailVerification(credential.user);
      showStatus("Tautan verifikasi baru telah dikirim. Periksa inbox atau folder spam.");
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
