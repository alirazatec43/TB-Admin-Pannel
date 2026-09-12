import { useState } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase/config";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff, AlertTriangle, ArrowRight } from "lucide-react";

export const DEFAULT_ADMIN_EMAIL = "trustbuyapp03@gmail.com";
export const DEFAULT_ADMIN_PASSWORD = "Tru$tBuy@123";

const getFriendlyError = (code) => {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "The email or password you entered is incorrect.";
    case "auth/email-already-in-use":
      return "This admin account already exists. Please try signing in.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please try again in a moment.";
    case "auth/network-request-failed":
      return "Network error — please check your connection.";
    default:
      return "Something went wrong. Please try again.";
  }
};

const ensureDefaultAdminAccount = async () => {
  try {
    await signInWithEmailAndPassword(auth, DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD);
    return true;
  } catch (err) {
    if (err?.code === "auth/user-not-found" || err?.code === "auth/invalid-credential") {
      await createUserWithEmailAndPassword(auth, DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD);
      return true;
    }
    throw err;
  }
};

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [password, setPassword] = useState(DEFAULT_ADMIN_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleLogin = async () => {
    setError("");
    const trimmedEmail = email.trim();
    const isDefaultAdmin = trimmedEmail.toLowerCase() === DEFAULT_ADMIN_EMAIL.toLowerCase() && password === DEFAULT_ADMIN_PASSWORD;

    if (!trimmedEmail) return setError("Please enter your email address.");
    if (!isValidEmail(trimmedEmail)) return setError("Please enter a valid email address.");
    if (!password) return setError("Please enter your password.");

    try {
      setLoading(true);

      if (isDefaultAdmin) {
        await ensureDefaultAdminAccount();
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }

      if (rememberMe) {
        sessionStorage.setItem("trustbuy_admin_session", "true");
      }
      navigate("/dashboard");
    } catch (err) {
      setError(getFriendlyError(err?.code));
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => { if (e.key === "Enter" && !loading) handleLogin(); };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.14),_transparent_28%),linear-gradient(135deg,#eef2ff_0%,#f8fafc_40%,#edf2f7_100%)] flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
      <div className="w-full max-w-5xl overflow-hidden rounded-[30px] border border-slate-200/80 bg-white/90 shadow-[0_30px_90px_rgba(15,23,42,0.12)] backdrop-blur-sm">
        <div className="grid lg:grid-cols-[320px_1fr]">
          <aside className="relative overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#4f46e5] p-6 lg:p-8">
            <div className="absolute -left-12 -top-12 h-32 w-32 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -right-8 bottom-8 h-28 w-28 rounded-full bg-indigo-400/20 blur-3xl" />

            <div className="relative z-10 flex h-full flex-col justify-center">
              <div className="inline-flex w-fit items-center gap-3 rounded-[22px] border border-white/15 bg-white/8 px-3.5 py-2.5 shadow-[0_18px_35px_rgba(15,23,42,0.22)] backdrop-blur-sm">
                <div className="flex h-12 w-12 items-center justify-center rounded-[18px] bg-white/10 ring-1 ring-white/15 shadow-inner shadow-white/10">
                  <img src="/tbLogo.png" alt="TrustBuy logo" className="h-9 w-9 rounded-[14px] object-contain" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/60">Trusted finance</p>
                  <h2 className="text-lg font-black tracking-tight text-white">TrustBuy</h2>
                </div>
              </div>

              <div className="mt-8 max-w-xs">
                <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/80">
                  Admin portal
                </span>
                <h1 className="mt-4 text-3xl font-black leading-tight text-white">
                  Secure marketplace operations.
                </h1>
              </div>
            </div>
          </aside>

          <main className="bg-slate-50/80 p-6 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-[16px] border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 text-indigo-600 shadow-[0_10px_24px_rgba(99,102,241,0.12)]">
                    <img src="/tbLogo.png" alt="TrustBuy small logo" className="h-8 w-8 rounded-[12px] object-contain" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">Access</p>
                    <p className="text-sm font-extrabold text-slate-800">TrustBuy Admin</p>
                  </div>
                </div>
              </div>

              <div className="mt-10">
                <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-[2.25rem]">Welcome back</h2>
                <p className="mt-2 text-sm text-slate-500">Sign in to access your administrative dashboard.</p>
              </div>

              <div className="mt-8 space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-700">Email Address</label>
                  <div className="relative">
                    <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 py-3.5 text-base text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                      placeholder="admin@trustbuy.com"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="block text-sm font-bold text-slate-700">Password</label>
                    <a href="/forget-password" className="text-sm font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline">
                      Forgot Password?
                    </a>
                  </div>
                  <div className="relative">
                    <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-11 py-3.5 text-base text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg border-none bg-transparent p-1 text-slate-500 transition hover:text-slate-700"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-3 select-none text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded accent-indigo-600"
                  />
                  Remember me
                </label>

                {error && (
                  <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">
                    <AlertTriangle size={18} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  onClick={handleLogin}
                  disabled={loading}
                  className="mt-3 flex w-full items-center justify-center gap-3 rounded-2xl border-none bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3.5 text-base font-extrabold text-white shadow-[0_18px_28px_-18px_rgba(79,70,229,0.8)] transition-all hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-80"
                >
                  {loading ? "Signing in..." : <>
                    Login to Dashboard
                    <ArrowRight size={18} />
                  </>}
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
