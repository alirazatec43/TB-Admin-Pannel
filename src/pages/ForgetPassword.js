import { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase/config";

const MailIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="M2 7l10 7 10-7" />
  </svg>
);

export default function ForgetPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async () => {
    setError("");
    if (!email) {
      setError("Please enter your email address.");
      return;
    }
    try {
      setLoading(true);
      await sendPasswordResetEmail(auth, email);
      setSent(true);
    } catch (err) {
      if (err.code === "auth/user-not-found") {
        setError("No account found with this email address.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen relative flex items-center justify-center overflow-hidden"
      style={{ background: "linear-gradient(135deg, #eef2ff 0%, #f0f7ff 40%, #e8f0fe 70%, #dde8fb 100%)" }}
    >
      <div
        className="absolute -top-20 -left-20 w-80 h-80 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(191,219,254,0.55) 0%, rgba(219,234,254,0.2) 70%)", filter: "blur(40px)" }}
      />
      <div
        className="absolute -bottom-16 -right-16 w-72 h-72 rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(191,219,254,0.5) 0%, rgba(219,234,254,0.15) 70%)", filter: "blur(40px)" }}
      />

      <div className="flex flex-col items-center gap-6 w-full max-w-md px-4 py-5 z-10">

        <div className="flex flex-col items-center gap-2">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)", boxShadow: "0 8px 24px rgba(37,99,235,0.3)" }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path d="M4 8v4h4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M4 12a8 8 0 018-8" stroke="white" strokeWidth="2" strokeLinecap="round"/>
              <path d="M12 6v6l4 2" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight m-0">TrustBuy Admin</h1>
          <p className="text-sm text-gray-500 text-center m-0">Password Recovery Portal</p>
        </div>

        <div
          className="w-full rounded-2xl px-7 py-8 flex flex-col gap-5"
          style={{
            background: "rgba(255,255,255,0.95)",
            backdropFilter: "blur(12px)",
            boxShadow: "0 4px 32px rgba(59,130,246,0.08), 0 1px 4px rgba(0,0,0,0.04)",
            border: "1px solid rgba(230,230,230,0.8)",
          }}
        >
          {sent ? (
            <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700 font-medium text-center">
              Reset link sent. Please check your email inbox.
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-700">Email Address</label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 flex items-center pointer-events-none">
                    <MailIcon />
                  </span>
                  <input
                    type="email"
                    placeholder="admin@trustbuy.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleReset()}
                    className="w-full pl-10 pr-4 py-3 rounded-xl text-sm text-gray-700 bg-gray-50 border border-gray-200 outline-none transition-all duration-200 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 focus:bg-white"
                  />
                </div>
              </div>

              {error && (
                <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 font-medium text-center">
                  {error}
                </div>
              )}

              <button
                onClick={handleReset}
                disabled={loading}
                className="w-full py-3.5 rounded-xl text-white text-sm font-bold tracking-wide border-none cursor-pointer transition-all duration-200 hover:opacity-90 active:scale-95 disabled:opacity-80"
                style={{ background: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)", boxShadow: "0 4px 16px rgba(37,99,235,0.35)" }}
              >
                {loading ? "Sending..." : "Send Reset Link"}
              </button>
            </>
          )}

          <div className="h-px bg-gray-200 w-full" />

          <div className="flex justify-center">
            <a href="/" className="flex items-center gap-2 text-sm text-blue-600 font-medium no-underline hover:underline">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 5l-7 7 7 7" />
              </svg>
              Back to Login
            </a>
          </div>

        </div>
      </div>
    </div>
  );
}