import { auth } from "./firebase-config.js";

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxyC826t5XO5CXdk3JVRgUZVdFJkG8tWY1m0hcEjkG63yqeIcnh9Hi84fwjJ3ZP5CTk/exec";
const PENDING_REQUEST_TIMEOUT_MS = 60000;
const pendingRequests = new Map();
let bridgeFrame = null;
let bridgeReady = null;

function isConfigured() {
  return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/.test(SCRIPT_URL);
}

function isAppsScriptOrigin(origin) {
  try {
    const hostname = new URL(origin).hostname;
    return hostname === "script.google.com" ||
      hostname === "script.googleusercontent.com" ||
      hostname.endsWith(".googleusercontent.com");
  } catch {
    return false;
  }
}

function getBridgeFrameWindow() {
  if (!bridgeFrame) return null;
  try {
    return bridgeFrame.contentWindow.frames[0] || bridgeFrame.contentWindow;
  } catch {
    return bridgeFrame.contentWindow;
  }
}

function handleBridgeMessage(event) {
  const bridgeWindow = getBridgeFrameWindow();
  if (!bridgeWindow || event.source !== bridgeWindow || !isAppsScriptOrigin(event.origin)) return;
  const message = event.data;
  if (!message || typeof message !== "object") return;

  if (message.type === "lumicentia:ready") {
    bridgeReady?.resolve();
    return;
  }
  if (message.type !== "lumicentia:response" || !pendingRequests.has(message.id)) return;

  const request = pendingRequests.get(message.id);
  window.clearTimeout(request.timeoutId);
  pendingRequests.delete(message.id);
  if (!message.response || message.response.ok !== true) {
    request.reject(new Error(message.response?.error || "Backend tiket gagal memproses permintaan."));
    return;
  }
  request.resolve(message.response.result);
}

function ensureBridge() {
  if (!isConfigured()) {
    return Promise.reject(new Error("Backend tiket belum dikonfigurasi. Ikuti langkah Apps Script di README."));
  }
  if (bridgeReady) return bridgeReady.promise;

  window.addEventListener("message", handleBridgeMessage);
  bridgeFrame = document.createElement("iframe");
  bridgeFrame.title = "Lumicentia ticket service";
  bridgeFrame.setAttribute("aria-hidden", "true");
  bridgeFrame.tabIndex = -1;
  bridgeFrame.style.cssText = "position:fixed;width:1px;height:1px;left:-10px;bottom:0;border:0;opacity:0;pointer-events:none";

  let resolveReady;
  let rejectReady;
  const readyPromise = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  const timeoutId = window.setTimeout(() => {
    bridgeFrame?.remove();
    bridgeFrame = null;
    bridgeReady = null;
    rejectReady(new Error("Spreadsheet belum merespons. Coba muat ulang halaman."));
  }, PENDING_REQUEST_TIMEOUT_MS);
  bridgeReady = {
    promise: readyPromise.finally(() => window.clearTimeout(timeoutId)),
    resolve: () => resolveReady(),
    reject: (error) => rejectReady(error)
  };
  bridgeFrame.src = SCRIPT_URL;
  document.body.append(bridgeFrame);
  return bridgeReady.promise;
}

export async function requestTicketApi(user, action, payload = {}) {
  if (!user || auth.currentUser?.uid !== user.uid) {
    throw new Error("Login diperlukan untuk mengakses tiket.");
  }
  await ensureBridge();
  const idToken = await user.getIdToken();
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      pendingRequests.delete(requestId);
      reject(new Error("Layanan tiket belum merespons. Periksa koneksi dan coba lagi."));
    }, PENDING_REQUEST_TIMEOUT_MS);
    pendingRequests.set(requestId, { resolve, reject, timeoutId });
    const bridgeWindow = getBridgeFrameWindow();
    if (!bridgeWindow) {
      window.clearTimeout(timeoutId);
      pendingRequests.delete(requestId);
      reject(new Error("Frame Apps Script belum siap. Muat ulang halaman dan coba lagi."));
      return;
    }
    bridgeWindow.postMessage({
      type: "lumicentia:request",
      id: requestId,
      action,
      payload: { ...payload, idToken }
    }, "*");
  });
}
