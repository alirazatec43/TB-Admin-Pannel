import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/config";

export async function logActivity(message) {
  try {
    await addDoc(collection(db, "activityLogs"), {
      message,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    console.log("Error logging activity:", error);
  }
}