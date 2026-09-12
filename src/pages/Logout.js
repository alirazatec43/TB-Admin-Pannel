import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase/config";
import { ShieldHalf, LogOut, AlertTriangle } from "lucide-react";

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
      setError("Could not log you out. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center px-4 overflow-hidden bg-[#f4f5fb]">
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(111,107,240,0.16), transparent 70%)", filter: "blur(40px)" }} />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(74,63,192,0.14), transparent 70%)", filter: "blur(40px)" }} />

      <div className="flex flex-col items-center gap-2.5 mb-8 z-10">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)", boxShadow: "0 8px 24px -4px rgba(111,107,240,0.5)" }}>
          <ShieldHalf size={26} color="white" strokeWidth={2.2} />
        </div>
        <h1 className="text-lg font-extrabold text-ink-900">TrustBuy</h1>
        <p className="text-[10px] font-bold text-slate-400 tracking-[0.16em]">ADMIN PORTAL</p>
      </div>

      <div className="bg-white rounded-3xl p-9 w-full max-w-md text-center z-10 shadow-card border border-slate-100">
        <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-5 text-rose-500">
          <LogOut size={26} />
        </div>

        <h2 className="text-xl font-extrabold text-ink-900 mb-2.5">Log out of TrustBuy?</h2>
        <p className="text-sm text-slate-500 leading-relaxed mb-6">
          You'll need to sign in again to access the admin dashboard.
        </p>

        {error && (
          <div className="flex items-center gap-2 px-4 py-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-600 font-semibold mb-5">
            <AlertTriangle size={14} className="shrink-0" /> {error}
          </div>
        )}

        <button
          onClick={handleLogout} disabled={loading}
          className="w-full py-3.5 rounded-2xl text-white text-sm font-bold border-none cursor-pointer hover:opacity-90 transition-all mb-3 disabled:opacity-80"
          style={{ background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)", boxShadow: "0 10px 24px -6px rgba(111,107,240,0.5)" }}
        >
          {loading ? "Logging out..." : "Yes, Logout"}
        </button>

        <button
          onClick={() => navigate(-1)} disabled={loading}
          className="w-full py-3.5 rounded-2xl text-brand-600 text-sm font-bold border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer transition-all disabled:opacity-60"
        >
          Cancel
        </button>
      </div>

      <p className="text-xs text-slate-400 mt-8 z-10">
        © {new Date().getFullYear()} TrustBuy Secure Infrastructure. All rights reserved.
      </p>
    </div>
  );
}
