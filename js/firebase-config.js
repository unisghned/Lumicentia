import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyABjgUOwR8hl_aI0S7CGQu3fX9KvxkiyVA",
  authDomain: "lumicentia-d3d18.firebaseapp.com",
  projectId: "lumicentia-d3d18",
  storageBucket: "lumicentia-d3d18.firebasestorage.app",
  messagingSenderId: "697616273103",
  appId: "1:697616273103:web:f7431433e54e320dc871ba"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);