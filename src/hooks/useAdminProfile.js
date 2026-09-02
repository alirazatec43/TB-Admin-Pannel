import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db, auth } from "../firebase/config";

// Fetches the logged-in admin's real name/photo from Firestore so every
// page's navbar shows the same real profile instead of a generic placeholder.
export default function useAdminProfile() {
  const [adminName, setAdminName] = useState("Admin");
  const [adminPhoto, setAdminPhoto] = useState("");

  useEffect(() => {
    const load = async () => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      try {
        const snap = await getDoc(doc(db, "users", currentUser.uid));
        if (snap.exists()) {
          const data = snap.data();
          if (data.name) setAdminName(data.name);
          if (data.photoURL) setAdminPhoto(data.photoURL);
        }
      } catch (error) {
        console.log("Error loading admin profile:", error);
      }
    };
    load();
  }, []);

  return { adminName, adminPhoto };
}