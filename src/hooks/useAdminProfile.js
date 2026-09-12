import { useState, useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { db, auth } from "../firebase/config";

const resolveMediaUrl = (value) => {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const resolved = resolveMediaUrl(item);
      if (resolved) return resolved;
    }
    return "";
  }
  if (value && typeof value === "object") {
    const candidates = [
      value.url,
      value.secure_url,
      value.src,
      value.link,
      value.imageUrl,
      value.imageURL,
      value.profilePic,
      value.photoURL,
      value.photoUrl,
      value.profileImageUrl,
      value.profileImageURL,
      value.mediaUrl,
      value.mediaURL,
      value.avatarURL,
      value.image,
      value.picture,
      value.fileUrl,
      value.fileURL,
      value.downloadURL,
    ];

    for (const candidate of candidates) {
      const resolved = resolveMediaUrl(candidate);
      if (resolved) return resolved;
    }
  }

  return "";
};

const getBestPhoto = (data = {}) => {
  const keys = [
    "photoURL", "profilePic", "avatar", "imageUrl", "imagesUrl", "imagesURL", "imageURL",
    "photoUrl", "photo", "profileImage", "profile_photo", "profilePicture", "profile_picture",
    "imgUrl", "image", "logo", "url", "profile", "avatarUrl", "profilePhoto", "profile_photo_url",
    "picture", "profileImageUrl", "profileImageURL", "mediaUrl", "mediaURL", "avatarURL",
    "userPhoto", "userPhotoUrl", "image_url", "profile_url", "profilePictureURL"
  ];

  for (const key of keys) {
    const resolved = resolveMediaUrl(data[key]);
    if (resolved) return resolved;
  }

  return "";
};

const readStoredProfile = () => {
  try {
    const raw = localStorage.getItem("trustbuy_admin_profile");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const persistAdminProfile = ({ name, photo }) => {
  const stored = readStoredProfile();
  const nextProfile = {
    ...stored,
    name: name || stored?.name || "Admin",
    photo: photo || stored?.photo || "",
  };

  try {
    localStorage.setItem("trustbuy_admin_profile", JSON.stringify(nextProfile));
  } catch (error) {
    console.log("Error saving admin profile cache:", error);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("trustbuy-admin-profile-update"));
  }

  return nextProfile;
};

export default function useAdminProfile() {
  const [authUser, setAuthUser] = useState(auth.currentUser);
  const [adminName, setAdminName] = useState(readStoredProfile()?.name || auth.currentUser?.displayName || "Admin");
  const [adminPhoto, setAdminPhoto] = useState(readStoredProfile()?.photo || auth.currentUser?.photoURL || "");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const syncFromStore = () => {
      const stored = readStoredProfile();
      if (stored?.name) setAdminName(stored.name);
      if (stored?.photo) setAdminPhoto(stored.photo);
      else if (authUser?.photoURL) setAdminPhoto(authUser.photoURL);
    };

    const currentUser = authUser;
    if (!currentUser) {
      syncFromStore();
      return;
    }

    const ref = doc(db, "users", currentUser.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          syncFromStore();
          return;
        }
        const data = snap.data();
        const name = data.name || "Admin";
        const photo = getBestPhoto(data) || authUser?.photoURL || "";
        setAdminName(name);
        setAdminPhoto(photo || "");

        persistAdminProfile({ name, photo: photo || "" });
      },
      (error) => {
        console.log("Error loading admin profile:", error);
        syncFromStore();
      }
    );

    const handleProfileUpdate = () => syncFromStore();
    window.addEventListener("trustbuy-admin-profile-update", handleProfileUpdate);

    return () => {
      unsub();
      window.removeEventListener("trustbuy-admin-profile-update", handleProfileUpdate);
    };
  }, [authUser?.uid]);

  return { adminName, adminPhoto };
}