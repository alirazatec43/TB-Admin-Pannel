import { useState, useEffect } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { updatePassword, updateEmail, EmailAuthProvider, reauthenticateWithCredential, updateProfile, onAuthStateChanged } from "firebase/auth";
import { db, auth } from "../firebase/config";
import { uploadToCloudinary } from "../utils/CloudinaryHelper";
import { persistAdminProfile } from "../hooks/useAdminProfile";
import Layout from "../component/Layout";
import { Modal, Button, Field, inputClass, useToast, Toast } from "../component/ui";
import { Camera, Loader2, ShieldCheck } from "lucide-react";
import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD } from "./Login";

const getProfileImageValue = (data = {}) => {
  const candidates = [
    data.photoURL, data.profilePic, data.avatar, data.imageUrl, data.photoUrl, data.photo,
    data.profileImage, data.profile_photo, data.logo, data.image, data.profilePicture,
    data.profile_picture, data.imgUrl, data.imageURL, data.url, data.profile,
    data.avatarUrl, data.profilePhoto, data.profile_photo_url, data.picture,
  ];

  for (const item of candidates) {
    if (typeof item === "string" && item.trim()) return item.trim();
    if (item && typeof item === "object") {
      const nested = item.url || item.secure_url || item.src || item.link;
      if (nested) return nested;
    }
  }

  return "";
};

export default function Settings() {
  const { toast, showToast } = useToast();
  const [authUser, setAuthUser] = useState(auth.currentUser);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [profilePreview, setProfilePreview] = useState(null);

  const [fullName, setFullName] = useState("TrustBuy Admin");
  const [email, setEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [phone, setPhone] = useState("");
  const [photoURL, setPhotoURL] = useState("");

  const [passwordModal, setPasswordModal] = useState(false);
  const [emailModal, setEmailModal] = useState(false);

  const [oldPassword, setOldPassword] = useState(DEFAULT_ADMIN_PASSWORD);
  const [newPassword, setNewPassword] = useState(DEFAULT_ADMIN_PASSWORD);
  const [confirmPassword, setConfirmPassword] = useState(DEFAULT_ADMIN_PASSWORD);
  const [passwordError, setPasswordError] = useState("");

  const [emailPassword, setEmailPassword] = useState(DEFAULT_ADMIN_PASSWORD);
  const [newEmail, setNewEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [emailError, setEmailError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => setAuthUser(user));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authUser) {
      setLoading(false);
      return;
    }

    const loadProfile = async () => {
      try {
        setLoading(true);
        const ref = doc(db, "users", authUser.uid);
        const snap = await getDoc(ref);

        if (snap.exists()) {
          const data = snap.data();
          const nextName = data.name || authUser.displayName || "TrustBuy Admin";
          const nextPhoto = getProfileImageValue(data) || authUser.photoURL || "";
          const nextPhone = data.phone || "";

          setFullName(nextName);
          setEmail(authUser.email || data.email || DEFAULT_ADMIN_EMAIL);
          setPhone(nextPhone);
          setPhotoURL(nextPhoto);
        } else {
          setFullName(authUser.displayName || "TrustBuy Admin");
          setEmail(authUser.email || DEFAULT_ADMIN_EMAIL);
          setPhone("");
          setPhotoURL(authUser.photoURL || "");
        }
      } catch (error) {
        console.error("Error loading admin profile:", error);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [authUser]);

  const saveProfileToFirestore = async (nextName, nextPhone, nextPhoto) => {
    if (!authUser) return;

    const safeName = (nextName || "TrustBuy Admin").trim() || "TrustBuy Admin";
    const nextPayload = {
      name: safeName,
      phone: nextPhone || "",
      photoURL: nextPhoto || "",
      imageUrl: nextPhoto || "",
      profilePic: nextPhoto || "",
    };

    // 🔥 Firestore aur Firebase Auth dono ko ek sath update karna
    await setDoc(doc(db, "users", authUser.uid), nextPayload, { merge: true });
    
    try {
      await updateProfile(authUser, {
        displayName: safeName,
        photoURL: nextPhoto || authUser.photoURL || "",
      });
    } catch (e) {
      console.warn("Auth profile update skipped:", e);
    }

    // Topbar ya sidebar ke liye local state/persist helper update karna
    persistAdminProfile({
      name: safeName,
      photo: nextPhoto || authUser.photoURL || "",
    });
  };

  const handleSaveProfile = async () => {
    if (!authUser) {
      showToast("No active session found.", "error");
      return;
    }

    try {
      setSaving(true);
      const safeName = (fullName || "TrustBuy Admin").trim() || "TrustBuy Admin";
      await saveProfileToFirestore(safeName, phone, photoURL);
      showToast("Profile saved successfully.", "success");
    } catch (error) {
      console.error("Error saving profile:", error);
      showToast("Failed to save profile.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !authUser) return;
    if (!file.type.startsWith("image/")) {
      showToast("Only image files are allowed.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Image must be smaller than 5MB.", "error");
      return;
    }

    try {
      setUploadingPhoto(true);
      // Cloudinary par image upload karke secure URL lena
      const imageUrl = await uploadToCloudinary(file);
      if (!imageUrl) {
        showToast("Upload failed. Please try again.", "error");
        return;
      }

      setPhotoURL(imageUrl);
      setProfilePreview(imageUrl);
      
      // Foran Firestore mein save karna taake refresh par bhi image rahe
      await saveProfileToFirestore(fullName, phone, imageUrl);
      showToast("Profile picture updated successfully.", "success");
    } catch (error) {
      console.error("Error uploading photo:", error);
      showToast("Upload failed. Please try again.", "error");
    } finally {
      setUploadingPhoto(false);
      event.target.value = "";
    }
  };

  const handleChangePassword = async () => {
    setPasswordError("");
    if (!authUser) return;
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }

    try {
      const credential = EmailAuthProvider.credential(authUser.email, oldPassword);
      await reauthenticateWithCredential(authUser, credential);
      await updatePassword(authUser, newPassword);
      setPasswordModal(false);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password changed successfully.", "success");
    } catch (error) {
      console.error("Error changing password:", error);
      setPasswordError("Current password is incorrect or something went wrong.");
    }
  };

  const handleChangeEmail = async () => {
    setEmailError("");
    if (!authUser) return;
    if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    if (!emailPassword) {
      setEmailError("Please enter your current password.");
      return;
    }

    try {
      const credential = EmailAuthProvider.credential(authUser.email, emailPassword);
      await reauthenticateWithCredential(authUser, credential);
      await updateEmail(authUser, newEmail);
      await setDoc(doc(db, "users", authUser.uid), { email: newEmail }, { merge: true });
      setEmail(newEmail);
      setEmailModal(false);
      setNewEmail("");
      setEmailPassword("");
      showToast("Email updated successfully.", "success");
    } catch (error) {
      console.error("Error updating email:", error);
      if (error.code === "auth/email-already-in-use") {
        setEmailError("This email is already in use by another account.");
      } else if (error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
        setEmailError("Current password is incorrect.");
      } else {
        setEmailError("Something went wrong. Please try again.");
      }
    }
  };

  return (
    <Layout title="Settings">
      <Toast toast={toast} />

      {passwordModal && (
        <Modal title="Change password" onClose={() => setPasswordModal(false)}>
          {passwordError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">
              {passwordError}
            </div>
          )}

          <div className="space-y-4">
            <Field label="Current password">
              <input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className={inputClass} placeholder="Enter current password" />
            </Field>
            <Field label="New password">
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} placeholder="Enter new password" />
            </Field>
            <Field label="Confirm password">
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} placeholder="Confirm new password" />
            </Field>
            <Button onClick={handleChangePassword}>Update password</Button>
          </div>
        </Modal>
      )}

      {emailModal && (
        <Modal title="Change email address" onClose={() => setEmailModal(false)}>
          {emailError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">
              {emailError}
            </div>
          )}

          <div className="space-y-4">
            <Field label="Current email">
              <input value={email} disabled className={`${inputClass} bg-slate-100 text-slate-500`} />
            </Field>
            <Field label="New email">
              <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={inputClass} placeholder="Enter new email address" />
            </Field>
            <Field label="Confirm with current password">
              <input type="password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} className={inputClass} placeholder="Enter current password" />
            </Field>
            <Button onClick={handleChangeEmail}>Update email</Button>
          </div>
        </Modal>
      )}

      {profilePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-5 backdrop-blur-sm" onClick={() => setProfilePreview(null)}>
          <div className="relative max-w-[90vw] rounded-[28px] bg-white p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setProfilePreview(null)}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-lg text-white"
            >
              ×
            </button>
            <img src={profilePreview} alt="Admin preview" className="max-h-[80vh] max-w-[80vw] rounded-[20px] object-contain" />
          </div>
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-[2.2rem] font-extrabold tracking-[-0.05em] text-slate-900">Settings</h1>
        <p className="mt-2 text-base text-slate-500">Manage your admin profile, security, and platform preferences.</p>
      </div>

      <div className="rounded-[30px] border border-slate-200/80 bg-white p-6 shadow-[0_14px_40px_rgba(15,23,42,0.05)] md:p-8">
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-10 text-sm text-slate-400">
            <Loader2 className="animate-spin" size={16} />
            Loading profile...
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-5 border-b border-slate-100 pb-6 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-1 items-center gap-5 min-w-0">
                <div className="relative flex h-[120px] w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-[30px] bg-gradient-to-br from-[#edf0ff] via-[#ebe7ff] to-[#dfe4ff] shadow-[0_14px_28px_rgba(109,104,240,0.18)]">
                  {photoURL ? (
                    <img
                      src={photoURL}
                      alt="Admin profile"
                      className="h-full w-full cursor-pointer object-cover"
                      onClick={() => setProfilePreview(photoURL)}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        const fallback = e.currentTarget.parentElement?.querySelector(".admin-initial-avatar");
                        if (fallback) fallback.style.display = "flex";
                      }}
                    />
                  ) : null}

                  <div
                    className={`admin-initial-avatar ${photoURL ? "hidden" : "flex"} h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#edf0ff] via-[#ebe7ff] to-[#dfe4ff]`}
                  >
                    <img src="/tbLogo.png" alt="TrustBuy logo" className="h-[70px] w-[70px] object-contain" />
                  </div>

                  <label className="absolute -bottom-1 -right-1 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-4 border-white bg-gradient-to-r from-[#6c6af1] to-[#4a3fc0] text-white shadow-[0_8px_18px_rgba(89,77,228,0.35)]">
                    <Camera size={15} />
                    <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={uploadingPhoto} />
                  </label>
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="text-[2.25rem] font-extrabold tracking-[-0.06em] text-slate-900 leading-none">{fullName || "TrustBuy Admin"}</h2>
                  <p className="mt-3 text-[1.05rem] text-slate-500">{email}</p>
                </div>
              </div>

              <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-[0.95rem] font-semibold text-emerald-700">
                <ShieldCheck size={15} />
                Verified admin
              </div>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-2">
              <Field label="Full name">
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
              </Field>

              <Field label="Email address">
                <div className="flex gap-2">
                  <input value={email} readOnly className={`${inputClass} h-[54px] bg-slate-100 text-slate-500`} />
                  <button
                    type="button"
                    onClick={() => setEmailModal(true)}
                    className="h-[54px] min-w-[110px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-[#4f46e5] hover:bg-[#f5f3ff]"
                  >
                    Update
                  </button>
                </div>
              </Field>

              <Field label="Phone number">
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputClass} h-[54px]`} placeholder="Enter phone number" />
              </Field>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setPasswordModal(true)}
                  className="h-[54px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Change password
                </button>
              </div>
            </div>

            <div className="mt-8 flex flex-col items-center justify-end gap-4 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setFullName("TrustBuy Admin");
                  setPhone("");
                  setPhotoURL("");
                }}
                className="inline-flex items-center justify-center rounded-xl border border-[#dfe3ff] bg-white px-5 py-3 text-sm font-bold text-[#4f46e5] hover:bg-[#f4f5ff]"
              >
                Discard changes
              </button>

              <Button onClick={handleSaveProfile} className="min-w-[190px]" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}