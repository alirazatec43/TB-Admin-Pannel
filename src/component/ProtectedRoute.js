import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/config";

// Wraps any page that should only be reachable by a logged-in admin.
// While Firebase is checking the session, show a simple loading state
// instead of flashing the page content or redirecting too early.
export default function ProtectedRoute({ children }) {
  const [checking, setChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const fallbackSession = sessionStorage.getItem("trustbuy_admin_session") === "true";
      setIsAuthenticated(!!user || fallbackSession);
      setChecking(false);
    });
    return () => unsubscribe();
  }, []);

  const fallbackSession = sessionStorage.getItem("trustbuy_admin_session") === "true";
  if (!checking && (fallbackSession || isAuthenticated)) {
    return children;
  }

  if (checking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f4f5fb]">
        <div className="w-7 h-7 border-[3px] border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-400 font-medium">Checking session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return children;
}
