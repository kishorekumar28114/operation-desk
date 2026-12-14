import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function PublicOnlyRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <div className="grid min-h-screen place-items-center text-sm text-slate-600">Restoring session…</div>;
  }
  return user ? <Navigate to="/" replace /> : <Outlet />;
}
