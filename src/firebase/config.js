// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);

let analytics = null;
if (typeof window !== "undefined") {
  isSupported().then((supported) => {
    if (supported) analytics = getAnalytics(app);
  }).catch(() => {
    analytics = null;
  });
}

// Export these so the rest of the app (Login, Logout, Dashboard, etc.) can use them
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export { analytics };