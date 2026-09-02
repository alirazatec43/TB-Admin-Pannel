import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBCCmPNNbrmQ5Lr2s2h8eg1Rdacy2DhsQ4",
  authDomain: "trustbuyapp-48e0a.firebaseapp.com",
  databaseURL: "https://trustbuyapp-48e0a-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "trustbuyapp-48e0a",
  storageBucket: "trustbuyapp-48e0a.firebasestorage.app",
  messagingSenderId: "24664146515",
  appId: "1:24664146515:web:45c214e93112f4d49ebca6",
  measurementId: "G-Q0RPLERPD8"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

// ✅ Cloudinary Config
export const CLOUDINARY = {
  cloudName: "twsvrcfg", // 👈 Badlo
  uploadPreset: "admin_pannel", // 👈 Badlo
};