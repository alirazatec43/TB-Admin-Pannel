import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase/config";

export default function Logout() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    setError("");
    try {
      setLoading(true);
      await signOut(auth);
      navigate("/");
    } catch (err) {
      setError("Logout nahi ho saka, dobara try karein.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ background: "linear-gradient(135deg, #eef2ff 0%, #f0f7ff 40%, #e8f0fe 70%, #dde8fb 100%)" }}>
      <div className="absolute top-0 left-0 w-72 h-72 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(191,219,254,0.4) 0%, transparent 70%)", filter: "blur(40px)" }} />
      <div className="absolute bottom-0 right-0 w-72 h-72 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(191,219,254,0.4) 0%, transparent 70%)", filter: "blur(40px)" }} />

      <div className="flex flex-col items-center gap-2 mb-8 z-10">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)", boxShadow: "0 8px 24px rgba(37,99,235,0.3)" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 01-8 0"/>
          </svg>
        </div>
        <h1 className="text-xl font-bold text-blue-700">TrustBuy</h1>
        <p className="text-xs font-semibold text-gray-500 tracking-widest">ADMIN PORTAL</p>
      </div>

      <div className="bg-white rounded-2xl p-10 w-full max-w-md text-center z-10" style={{ boxShadow: "0 4px 32px rgba(59,130,246,0.08), 0 1px 4px rgba(0,0,0,0.06)", border: "1px solid rgba(203,213,225,0.8)" }}>
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-5">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </div>

        <h2 className="text-2xl font-bold text-gray-900 mb-3">Logout Confirmation</h2>
        <p className="text-sm text-gray-600 leading-relaxed mb-6">
          Are you sure you want to log out? You will need to re-authenticate to access your admin dashboard.
        </p>

        {error && (
          <div className="w-full px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 font-medium text-center mb-6">
            ⚠️ {error}
          </div>
        )}

        <button onClick={handleLogout} disabled={loading} className="w-full py-4 rounded-xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90 transition-all mb-4 disabled:opacity-80" style={{ background: "linear-gradient(135deg, #1d4ed8, #2563eb)", boxShadow: "0 4px 16px rgba(37,99,235,0.3)" }}>
          {loading ? "Logging out..." : "Yes, Logout"}
        </button>

        <button onClick={() => navigate(-1)} disabled={loading} className="w-full py-4 rounded-xl text-blue-600 text-sm font-semibold border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer transition-all disabled:opacity-60">
          Cancel
        </button>
      </div>

      <p className="text-xs text-gray-400 mt-8 z-10">
        © {new Date().getFullYear()} TrustBuy Secure Infrastructure. All rights reserved.
      </p>
    </div>
  );
}