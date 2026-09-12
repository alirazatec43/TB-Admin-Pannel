import { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase/config";
import { ShieldHalf, Mail, ArrowLeft, CheckCircle2, AlertTriangle } from "lucide-react";

export default function ForgetPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async () => {
    setError("");
    if (!email) return setError("Please enter your email address.");
    try {
      setLoading(true);
      await sendPasswordResetEmail(auth, email);
      setSent(true);
    } catch (err) {
      if (err.code === "auth/user-not-found") setError("No account found with that email.");
      else if (err.code === "auth/invalid-email") setError("Please enter a valid email address.");
      else setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden bg-[#f4f5fb] px-4">
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(111,107,240,0.16), transparent 70%)", filter: "blur(40px)" }} />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(74,63,192,0.14), transparent 70%)", filter: "blur(40px)" }} />

      <div className="flex flex-col items-center gap-6 w-full max-w-md z-10">
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)", boxShadow: "0 8px 24px -4px rgba(111,107,240,0.5)" }}>
            <ShieldHalf size={26} color="white" strokeWidth={2.2} />
          </div>
          <h1 className="text-xl font-extrabold text-ink-900">TrustBuy Admin</h1>
          <p className="text-sm text-slate-400 text-center">Password Recovery Portal</p>
        </div>

        <div className="w-full rounded-3xl px-8 py-9 flex flex-col gap-5 bg-white shadow-card border border-slate-100">
          {sent ? (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500">
                <CheckCircle2 size={24} />
              </div>
              <p className="text-sm font-bold text-ink-900">Reset link sent!</p>
              <p className="text-xs text-slate-500">Check <span className="font-semibold">{email}</span> for instructions to reset your password.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600">Email Address</label>
                <div className="relative flex items-center">
                  <Mail size={16} className="absolute left-4 text-slate-400 pointer-events-none" />
                  <input
                    type="email" placeholder="admin@trustbuy.com" value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleReset()}
                    className="w-full pl-11 pr-4 py-3.5 rounded-2xl text-sm text-slate-700 bg-slate-50 border border-slate-200 outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-50 focus:bg-white"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 px-4 py-3 bg-rose-50 border border-rose-100 rounded-xl text-xs text-rose-600 font-semibold">
                  <AlertTriangle size={14} className="shrink-0" /> {error}
                </div>
              )}

              <button
                onClick={handleReset} disabled={loading}
                className="w-full py-3.5 rounded-2xl text-white text-sm font-bold border-none cursor-pointer transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-80"
                style={{ background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)", boxShadow: "0 10px 24px -6px rgba(111,107,240,0.5)" }}
              >
                {loading ? "Sending..." : "Send Reset Link"}
              </button>
            </>
          )}

          <div className="h-px bg-slate-100 w-full" />

          <div className="flex justify-center">
            <a href="/" className="flex items-center gap-2 text-sm text-brand-600 font-bold no-underline hover:underline">
              <ArrowLeft size={15} /> Back to Login
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
