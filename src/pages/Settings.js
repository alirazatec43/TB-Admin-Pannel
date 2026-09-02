import { useState, useEffect } from "react";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { updatePassword, updateEmail, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { db, auth } from "../firebase/config";
import { uploadToCloudinary } from "../utils/CloudinaryHelper";
import Sidebar from "../component/sidebar";

const settingsTabs = [
  { icon: "👤", label: "Admin Profile" },
  { icon: "🛡️", label: "Security" },
  { icon: "🔔", label: "Notifications" },
  { icon: "⚙️", label: "General Settings" },
];

const getInitials = (name) => {
  if (!name) return "A";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
};

export default function Settings() {
  const [activeTab, setActiveTab] = useState("Admin Profile");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [passwordModal, setPasswordModal] = useState(false);
  const [emailModal, setEmailModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const currentUser = auth.currentUser;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(currentUser?.email || "");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("Operations Management");
  const [originalProfile, setOriginalProfile] = useState({});
  const [photoURL, setPhotoURL] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [twoFactor, setTwoFactor] = useState(false);
  const [systemAlerts, setSystemAlerts] = useState(false);
  const [disputeReports, setDisputeReports] = useState(false);
  const [emailSummaries, setEmailSummaries] = useState(false);

  const [currency, setCurrency] = useState("USD ($)");
  const [retention, setRetention] = useState(24);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [emailPassword, setEmailPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [emailError, setEmailError] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      if (!currentUser) {
        setLoading(false);
        return;
      }
      try {
        const ref = doc(db, "users", currentUser.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          setFullName(data.name || "");
          setPhone(data.phone || "");
          setDepartment(data.department || "Operations Management");
          setPhotoURL(data.photoURL || "");
          setTwoFactor(!!data.preferences?.twoFactor);
          setSystemAlerts(!!data.preferences?.systemAlerts);
          setDisputeReports(!!data.preferences?.disputeReports);
          setEmailSummaries(!!data.preferences?.emailSummaries);
          setCurrency(data.preferences?.currency || "USD ($)");
          setRetention(data.preferences?.retention || 24);
          setOriginalProfile({ name: data.name || "", phone: data.phone || "", department: data.department || "Operations Management" });
        }
      } catch (error) {
        console.log("Error loading admin profile:", error);
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [currentUser]);

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const Toggle = ({ value, onChange }) => (
    <div onClick={onChange}
      className={`w-12 h-6 rounded-full cursor-pointer transition-all duration-300 flex items-center px-1 ${value ? "bg-blue-600" : "bg-gray-300"}`}>
      <div className={`w-4 h-4 bg-white rounded-full shadow transition-all duration-300 ${value ? "translate-x-6" : "translate-x-0"}`}></div>
    </div>
  );

  const handleSaveProfile = async () => {
    if (!currentUser) {
      showToast("No active session found.", "bg-red-500");
      return;
    }
    try {
      await setDoc(doc(db, "users", currentUser.uid), { name: fullName, phone, department }, { merge: true });
      setOriginalProfile({ name: fullName, phone, department });
      showToast("Profile saved successfully.", "bg-green-500");
    } catch (error) {
      console.log("Error saving profile:", error);
      showToast("Failed to save profile.", "bg-red-500");
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !currentUser) return;

    if (!file.type.startsWith("image/")) {
      showToast("Only image files are allowed.", "bg-red-500");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Image must be smaller than 5MB.", "bg-red-500");
      return;
    }

    try {
      setUploadingPhoto(true);
      const imageUrl = await uploadToCloudinary(file);

      if (!imageUrl) {
        showToast("Upload failed. Please try again.", "bg-red-500");
        return;
      }

      await setDoc(doc(db, "users", currentUser.uid), { photoURL: imageUrl }, { merge: true });
      setPhotoURL(imageUrl);
      showToast("Profile picture updated.", "bg-green-500");
    } catch (error) {
      console.log("Error saving photo:", error);
      showToast("Upload failed. Please try again.", "bg-red-500");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDiscard = () => {
    setFullName(originalProfile.name || "");
    setPhone(originalProfile.phone || "");
    setDepartment(originalProfile.department || "Operations Management");
  };

  const handleTogglePreference = async (key, value, setter) => {
    setter(value);
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, "users", currentUser.uid), { [`preferences.${key}`]: value });
    } catch (error) {
      console.log("Error saving preference:", error);
    }
  };

  const handleSaveGeneral = async () => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        "preferences.currency": currency,
        "preferences.retention": Number(retention),
      });
      showToast("Settings saved successfully.", "bg-green-500");
    } catch (error) {
      console.log("Error saving general settings:", error);
      showToast("Failed to save settings.", "bg-red-500");
    }
  };

  const handleChangePassword = async () => {
    setPasswordError("");
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, oldPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setPasswordModal(false);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password changed successfully.", "bg-green-500");
    } catch (error) {
      console.log("Error changing password:", error);
      setPasswordError("Current password is incorrect or something went wrong.");
    }
  };

  // 🔥 NEW: Change admin email — requires re-authentication for security
  const handleChangeEmail = async () => {
    setEmailError("");
    if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    if (!emailPassword) {
      setEmailError("Please enter your current password to confirm.");
      return;
    }
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, emailPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updateEmail(currentUser, newEmail);
      await setDoc(doc(db, "users", currentUser.uid), { email: newEmail }, { merge: true });
      setEmail(newEmail);
      setEmailModal(false);
      setNewEmail("");
      setEmailPassword("");
      showToast("Email address updated successfully.", "bg-green-500");
    } catch (error) {
      console.log("Error changing email:", error);
      if (error.code === "auth/email-already-in-use") {
        setEmailError("This email is already in use by another account.");
      } else if (error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
        setEmailError("Incorrect password.");
      } else {
        setEmailError("Something went wrong. Please try again.");
      }
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">

      {toast && (
        <div className={`fixed top-6 right-6 z-50 ${toast.color} text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold`}>
          {toast.msg}
        </div>
      )}

      {passwordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4"
          onClick={() => setPasswordModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Change Admin Password</h2>
              <button onClick={() => setPasswordModal(false)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            {passwordError && (
              <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 font-medium">
                {passwordError}
              </div>
            )}
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Current Password</label>
                <input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">New Password</label>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Confirm Password</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400" />
              </div>
              <button onClick={handleChangePassword}
                className="w-full py-3 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
                style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                Update Password
              </button>
            </div>
          </div>
        </div>
      )}

      {emailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 z-50 flex items-center justify-center p-4"
          onClick={() => setEmailModal(false)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Change Email Address</h2>
              <button onClick={() => setEmailModal(false)} className="text-gray-400 text-xl font-bold bg-transparent border-none cursor-pointer">✕</button>
            </div>
            {emailError && (
              <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 font-medium">
                {emailError}
              </div>
            )}
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Current Email</label>
                <input value={email} disabled
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-400 outline-none bg-gray-50" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">New Email</label>
                <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Enter new email address"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase block mb-1">Confirm with Current Password</label>
                <input type="password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-blue-400" />
              </div>
              <button onClick={handleChangeEmail}
                className="w-full py-3 rounded-xl text-white text-sm font-bold border-none cursor-pointer"
                style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                Update Email
              </button>
            </div>
          </div>
        </div>
      )}

      <Sidebar activeMenu="Settings" sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col md:ml-56">

        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-4">
            <button onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
              className="bg-transparent border-none cursor-pointer flex flex-col gap-1.5 p-1">
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
              <span className="block w-5 h-0.5 bg-gray-600"></span>
            </button>
            <h1 className="text-xl font-bold text-blue-600">Settings</h1>
          </div>
          <div className="flex items-center gap-2">
            {photoURL ? (
              <img src={photoURL} className="w-9 h-9 rounded-full object-cover" alt="profile" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">{getInitials(fullName)}</div>
            )}
            <div>
              <p className="text-sm font-semibold text-gray-800">{fullName || "Admin"}</p>
              <p className="text-xs text-gray-500">System Administrator</p>
            </div>
          </div>
        </div>

        <div className="flex flex-1">

          <div className="w-56 bg-white border-r border-gray-200 flex flex-col py-4 px-3 gap-1">
            {settingsTabs.map((tab) => (
              <div key={tab.label}
                onClick={() => setActiveTab(tab.label)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer transition-all text-sm font-medium ${activeTab === tab.label ? "bg-blue-50 text-blue-600" : "text-gray-600 hover:bg-gray-50"}`}>
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </div>
            ))}
          </div>

          <div className="flex-1 p-6 flex flex-col gap-5 overflow-y-auto">

            {loading ? (
              <p className="text-sm text-gray-400 text-center py-10">Loading profile...</p>
            ) : (
              <>
                {activeTab === "Admin Profile" && (
                <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-1">Admin Profile</h2>
                  <p className="text-sm text-gray-400 mb-5">Manage your personal information and public profile.</p>

                  <div className="flex items-center gap-5 mb-6">
                    <div className="relative">
                      {photoURL ? (
                        <img src={photoURL} className="w-24 h-24 rounded-2xl object-cover" alt="profile" />
                      ) : (
                        <div className="w-24 h-24 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-3xl">
                          {getInitials(fullName)}
                        </div>
                      )}
                      <label className="absolute bottom-1 right-1 w-7 h-7 bg-blue-600 rounded-full flex items-center justify-center cursor-pointer shadow-md">
                        {uploadingPhoto ? (
                          <span className="text-white text-xs">...</span>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                          </svg>
                        )}
                        <input type="file" className="hidden" accept="image/*" disabled={uploadingPhoto} onChange={handlePhotoUpload} />
                      </label>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">{fullName || "Unnamed Admin"}</h3>
                      <p className="text-sm text-gray-500">{email}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div>
                      <label className="text-xs font-semibold text-gray-400 uppercase block mb-1">Full Name</label>
                      <input value={fullName} onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-400 uppercase block mb-1">Email Address</label>
                      <div className="flex gap-2">
                        <input value={email} disabled
                          className="flex-1 px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-400 outline-none bg-gray-50" />
                        <button onClick={() => setEmailModal(true)}
                          className="px-3 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-blue-600 bg-white hover:bg-blue-50 cursor-pointer">
                          Change
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-400 uppercase block mb-1">Phone Number</label>
                      <input value={phone} onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-400 uppercase block mb-1">Department</label>
                      <select value={department} onChange={(e) => setDepartment(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-700 outline-none focus:border-blue-400 bg-white">
                        <option>Operations Management</option>
                        <option>Finance</option>
                        <option>Technology</option>
                        <option>Human Resources</option>
                        <option>Compliance</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-4">
                    <button onClick={handleDiscard}
                      className="text-sm font-semibold text-blue-600 hover:underline bg-transparent border-none cursor-pointer">
                      Discard Changes
                    </button>
                    <button onClick={handleSaveProfile}
                      className="px-6 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90"
                      style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                      Save Changes
                    </button>
                  </div>
                </div>
                )}

                {(activeTab === "Admin Profile" || activeTab === "Security" || activeTab === "Notifications") && (
                <div className="grid grid-cols-2 gap-5">

                  <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                    <h2 className="text-base font-bold text-gray-900 mb-4">Security Access</h2>
                    <div className="border border-gray-200 rounded-xl p-4 mb-4">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-semibold text-gray-800">Two-Factor Authentication</p>
                        <Toggle value={twoFactor} onChange={() => handleTogglePreference("twoFactor", !twoFactor, setTwoFactor)} />
                      </div>
                      <p className="text-xs text-gray-400">Secure your account with an additional layer of protection.</p>
                    </div>
                    <button onClick={() => setPasswordModal(true)}
                      className="w-full py-3 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 cursor-pointer flex items-center justify-center gap-2 transition-all">
                      Change Admin Password
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                    <h2 className="text-base font-bold text-gray-900 mb-4">Push Notifications</h2>
                    <div className="flex flex-col gap-4">
                      {[
                        { key: "systemAlerts", label: "System Health Alerts", sub: "Real-time status updates", value: systemAlerts, setter: setSystemAlerts },
                        { key: "disputeReports", label: "User Dispute Reports", sub: "Escalated support tickets", value: disputeReports, setter: setDisputeReports },
                        { key: "emailSummaries", label: "Email Summaries", sub: "Daily activity reporting", value: emailSummaries, setter: setEmailSummaries },
                      ].map((item) => (
                        <div key={item.key} className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{item.label}</p>
                            <p className="text-xs text-gray-400">{item.sub}</p>
                          </div>
                          <Toggle value={item.value} onChange={() => handleTogglePreference(item.key, !item.value, item.setter)} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                )}

                {(activeTab === "Admin Profile" || activeTab === "General Settings") && (
                <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-5">General System Settings</h2>
                  <div className="flex flex-col gap-0 divide-y divide-gray-100">

                    <div className="flex items-center justify-between py-4">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">Default Currency</p>
                        <p className="text-xs text-gray-400">Set the primary currency for financial monitoring across the platform.</p>
                      </div>
                      <select value={currency} onChange={(e) => setCurrency(e.target.value)}
                        className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 outline-none focus:border-blue-400 bg-white cursor-pointer">
                        <option>USD ($)</option>
                        <option>PKR (₨)</option>
                        <option>EUR (€)</option>
                        <option>GBP (£)</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between py-4">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">Data Retention Policy</p>
                        <p className="text-xs text-gray-400">Determine how long activity logs are kept before being archived (max 60 months).</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input type="number" value={retention} onChange={(e) => setRetention(Math.min(60, Math.max(1, e.target.value)))}
                          className="w-16 px-3 py-2 border border-gray-200 rounded-lg text-sm text-center outline-none focus:border-blue-400" />
                        <span className="text-sm text-gray-500 font-medium">Months</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end mt-4">
                    <button onClick={handleSaveGeneral}
                      className="px-6 py-2.5 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90"
                      style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)" }}>
                      Save Settings
                    </button>
                  </div>
                </div>
                )}
              </>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}