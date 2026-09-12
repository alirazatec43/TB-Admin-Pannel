import { useState, useCallback } from "react";
import { X, Inbox, CheckCircle2, XCircle, Info } from "lucide-react";

/* ---------- Toast ---------- */
export function useToast() {
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);
  return { toast, showToast };
}

const TOAST_STYLES = {
  success: { bg: "#16a34a", icon: CheckCircle2 },
  error: { bg: "#e11d48", icon: XCircle },
  info: { bg: "#334155", icon: Info },
  warning: { bg: "#d97706", icon: Info },
};

export function Toast({ toast }) {
  if (!toast) return null;
  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.success;
  const Icon = style.icon;
  return (
    <div
      className="fixed top-6 right-6 z-[100] flex items-center gap-2.5 text-white px-5 py-3.5 rounded-2xl shadow-card text-sm font-semibold animate-slide-up"
      style={{ background: style.bg }}
    >
      <Icon size={17} />
      {toast.message}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({ title, subtitle, onClose, children, maxWidth = "max-w-lg" }) {
  return (
    <div className="fixed inset-0 bg-ink-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
      <div
        className={`bg-white rounded-3xl shadow-card w-full ${maxWidth} max-h-[88vh] overflow-y-auto animate-scale-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 sticky top-0 bg-white z-10 rounded-t-3xl">
          <div>
            <h2 className="text-base font-bold text-ink-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 bg-transparent border-none cursor-pointer transition-colors">
            <X size={17} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Badge ---------- */
const BADGE_TONES = {
  green: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100",
  red: "bg-rose-50 text-rose-600 ring-1 ring-rose-100",
  orange: "bg-amber-50 text-amber-600 ring-1 ring-amber-100",
  blue: "bg-brand-50 text-brand-700 ring-1 ring-brand-100",
  gray: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
};
export function Badge({ tone = "gray", dot = true, children }) {
  const DOT_COLOR = { green: "bg-emerald-500", red: "bg-rose-500", orange: "bg-amber-500", blue: "bg-brand-500", gray: "bg-slate-400" };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide ${BADGE_TONES[tone] || BADGE_TONES.gray}`}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${DOT_COLOR[tone] || DOT_COLOR.gray}`} />}
      {children}
    </span>
  );
}

export const statusTone = (status, map) => {
  const s = (status || "").toUpperCase();
  return (map && map[s]) || "gray";
};

/* ---------- StatCard ---------- */
export function StatCard({ icon: Icon, label, value, sub, tone = "brand", onClick }) {
  const TONE_BG = {
    brand: "bg-gradient-to-br from-brand-500 to-brand-700 text-white",
    light: "bg-white text-ink-900 border border-slate-100",
  };
  const iconBg = tone === "brand" ? "bg-white/15" : "bg-brand-50 text-brand-600";
  return (
    <div
      onClick={onClick}
      className={`rounded-2.5xl p-5 shadow-soft transition-all duration-200 ${TONE_BG[tone]} ${onClick ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-card" : ""}`}
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${iconBg}`}>
        {Icon && <Icon size={19} strokeWidth={2.2} />}
      </div>
      <p className={`text-[11px] font-bold tracking-wider mb-1 ${tone === "brand" ? "text-white/70" : "text-slate-400"}`}>{label}</p>
      <p className="text-2xl font-extrabold">{value}</p>
      {sub && <p className={`text-xs mt-1 ${tone === "brand" ? "text-white/60" : "text-slate-400"}`}>{sub}</p>}
    </div>
  );
}

/* ---------- SectionCard ---------- */
export function SectionCard({ title, subtitle, actions, children, className = "" }) {
  return (
    <div className={`bg-white rounded-2.5xl border border-slate-100 shadow-soft p-5 md:p-6 ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
          <div>
            {title && <h2 className="text-[15px] font-bold text-ink-900">{title}</h2>}
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

/* ---------- Buttons ---------- */
export function Button({ children, variant = "primary", size = "md", className = "", ...props }) {
  const base = "inline-flex items-center justify-center gap-2 font-bold border-none cursor-pointer transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed";
  const sizes = { sm: "px-3.5 py-2 text-xs rounded-lg", md: "px-4.5 py-2.5 text-sm rounded-xl", lg: "px-5 py-3.5 text-sm rounded-2xl" };
  const variants = {
    primary: "text-white shadow-glow hover:opacity-90",
    danger: "text-white bg-rose-500 hover:bg-rose-600",
    success: "text-white bg-emerald-500 hover:bg-emerald-600",
    ghost: "text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200",
    outline: "text-slate-700 bg-white hover:bg-slate-50 border border-slate-200",
  };
  const style = variant === "primary" ? { background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)" } : {};
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} style={style} {...props}>
      {children}
    </button>
  );
}

/* ---------- Avatar ---------- */
const AVATAR_TONES = [
  ["#eef1ff", "#4a3fc0"], ["#fef3e2", "#c2650a"], ["#e6f9f0", "#0f9d58"],
  ["#fdeef4", "#c2185b"], ["#eefaff", "#0284c7"], ["#f1f0ff", "#6d28d9"],
];
export const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.trim().split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
};
export function Avatar({ name, photoURL, size = 36 }) {
  const seed = (name || "?").split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const [bg, fg] = AVATAR_TONES[seed % AVATAR_TONES.length];

  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name || "TrustBuy user"}
        style={{ width: size, height: size }}
        className="rounded-full object-cover ring-2 ring-white shadow-sm shrink-0"
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = "";
          e.currentTarget.style.display = "none";
          e.currentTarget.parentElement && (e.currentTarget.parentElement.querySelector(".fallback-avatar") || {}).style && (e.currentTarget.parentElement.querySelector(".fallback-avatar").style.display = "flex");
        }}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.38 }}
      className="fallback-avatar rounded-full flex items-center justify-center font-bold shrink-0"
    >
      {getInitials(name)}
    </div>
  );
}

/* ---------- EmptyState ---------- */
export function EmptyState({ icon: Icon = Inbox, title = "Nothing here yet", subtitle }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-3 text-slate-300">
        <Icon size={24} />
      </div>
      <p className="text-sm font-semibold text-slate-500">{title}</p>
      {subtitle && <p className="text-xs text-slate-400 mt-1 max-w-xs">{subtitle}</p>}
    </div>
  );
}

/* ---------- Pagination ---------- */
export function Pagination({ page, totalPages, onChange, label }) {
  return (
    <div className="flex items-center justify-between mt-5 flex-wrap gap-3">
      <p className="text-xs text-slate-400">{label}</p>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onChange(Math.max(page - 1, 1))}
          disabled={page === 1}
          className="px-3.5 py-2 rounded-lg text-xs font-bold border border-slate-200 text-slate-600 bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
        >
          Previous
        </button>
        <span className="text-xs font-semibold text-slate-500 px-2">{page} / {totalPages || 1}</span>
        <button
          onClick={() => onChange(Math.min(page + 1, totalPages))}
          disabled={page === totalPages || totalPages === 0}
          className="px-3.5 py-2 rounded-lg text-xs font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer border-none"
          style={{ background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)" }}
        >
          Next
        </button>
      </div>
    </div>
  );
}

/* ---------- Loading ---------- */
export function LoadingRows({ label = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3">
      <div className="w-6 h-6 border-[3px] border-brand-200 border-t-brand-600 rounded-full animate-spin" />
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}

/* ---------- Field ---------- */
export function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{label}</label>
      {children}
    </div>
  );
}
export const inputClass = "w-full px-4 py-2.75 border border-slate-200 rounded-xl text-sm text-slate-700 outline-none transition-all focus:border-brand-400 focus:ring-4 focus:ring-brand-50 bg-slate-50 focus:bg-white";

/* ---------- Toggle ---------- */
export function Toggle({ value, onChange }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`w-11 h-6 rounded-full cursor-pointer transition-all duration-300 flex items-center px-1 border-none ${value ? "" : "bg-slate-300"}`}
      style={value ? { background: "linear-gradient(135deg, #6f6bf0, #4a3fc0)" } : {}}
    >
      <div className={`w-4 h-4 bg-white rounded-full shadow transition-all duration-300 ${value ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  );
}
