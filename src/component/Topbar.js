import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, orderBy, limit, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/config";
import { Menu, Search, Bell, ChevronDown, Settings as SettingsIcon, LogOut } from "lucide-react";

const timeAgo = (timestamp) => {
  if (!timestamp) return "";
  const ms = timestamp?.toDate ? timestamp.toDate().getTime() : Number(timestamp) || new Date(timestamp).getTime();
  if (isNaN(ms)) return "";
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

export default function Topbar({ title, subtitle, search, onSearchChange, searchPlaceholder, adminName, adminPhoto, setSidebarOpen }) {
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);

  useEffect(() => {
    const q = query(collection(db, "notifications"), orderBy("timestamp", "desc"), limit(6));
    const unsub = onSnapshot(q, (snap) => setNotifs(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {});
    return () => unsub();
  }, []);

  const unreadCount = notifs.filter((n) => !n.read).length;
  const closeAll = () => { setProfileOpen(false); setBellOpen(false); };

  return (
    <header
      className="sticky top-0 z-20 flex items-center gap-3 px-4 md:px-6 py-3.5 bg-white/85 backdrop-blur-xl border-b border-slate-100 shadow-[0_1px_0_rgba(15,23,42,0.03)]"
      onClick={closeAll}
    >
      <button
        onClick={(e) => { e.stopPropagation(); setSidebarOpen(true); }}
        className="lg:hidden shrink-0 w-9 h-9 rounded-lg flex items-center justify-center bg-slate-50 border border-slate-100 text-slate-500 cursor-pointer"
      >
        <Menu size={18} />
      </button>

      {title && (
        <div className="hidden md:block mr-2 shrink-0">
          <h1 className="text-[15px] font-bold text-ink-900 leading-tight">{title}</h1>
          {subtitle && <p className="text-xs text-slate-400 leading-tight">{subtitle}</p>}
        </div>
      )}

      {onSearchChange && (
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            type="text"
            placeholder={searchPlaceholder || "Search..."}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm outline-none focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-50 transition-all"
          />
        </div>
      )}

      <div className="flex-1" />

      <div className="relative shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); setBellOpen(!bellOpen); setProfileOpen(false); }}
          className="relative w-9 h-9 rounded-full flex items-center justify-center bg-slate-50 hover:bg-slate-100 border border-slate-100 text-slate-500 cursor-pointer transition-colors"
        >
          <Bell size={17} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center border-2 border-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
        {bellOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 mt-2 w-80 bg-white border border-slate-100 rounded-2xl shadow-card z-50 overflow-hidden animate-scale-in origin-top-right"
          >
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <p className="text-sm font-bold text-ink-900">Notifications</p>
              {unreadCount > 0 && <span className="text-[11px] font-semibold text-brand-600">{unreadCount} unread</span>}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {notifs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No notifications yet.</p>
              ) : (
                notifs.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      setBellOpen(false);
                      if (n.route) navigate(n.route);
                    }}
                    className={`px-4 py-3 border-b border-slate-50 last:border-0 cursor-pointer hover:bg-slate-50 ${!n.read ? "bg-brand-50/40" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-ink-900 truncate">{n.title || "Notification"}</p>
                      <span className="text-[10px] text-slate-400 shrink-0">{timeAgo(n.timestamp)}</span>
                    </div>
                    {n.body && <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.body}</p>}
                  </div>
                ))
              )}
            </div>
            <button
              onClick={() => { setBellOpen(false); navigate("/notifications"); }}
              className="w-full py-2.5 text-xs font-bold text-brand-600 bg-slate-50 hover:bg-slate-100 border-none cursor-pointer"
            >
              View all notifications
            </button>
          </div>
        )}
      </div>

      <div className="relative shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); setProfileOpen(!profileOpen); setBellOpen(false); }}
          className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-slate-50 border-none bg-transparent cursor-pointer"
        >
          <img
            src={adminPhoto || "/tbLogo.png"}
            className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-sm bg-white"
            alt="TrustBuy profile"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/tbLogo.png"; }}
          />
          <div className="hidden sm:block text-left">
            <p className="text-xs font-bold text-ink-900 leading-tight max-w-[110px] truncate">{adminName || "TrustBuy Admin"}</p>
            <p className="text-[10px] text-slate-400 leading-tight">Super Admin</p>
          </div>
          <ChevronDown size={14} className="text-slate-400 hidden sm:block" />
        </button>
        {profileOpen && (
          <div onClick={(e) => e.stopPropagation()} className="absolute right-0 mt-2 w-52 bg-white border border-slate-100 rounded-2xl shadow-card z-50 p-1.5 animate-scale-in origin-top-right">
            <button onClick={() => navigate("/settings")} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 bg-transparent border-none cursor-pointer">
              <SettingsIcon size={15} /> Settings
            </button>
            <button onClick={() => navigate("/logout")} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-500 hover:bg-rose-50 bg-transparent border-none cursor-pointer">
              <LogOut size={15} /> Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
