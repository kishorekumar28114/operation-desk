import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function ProtectedRoute() {
  const { user, isLoading, sessionError, sessionExpired, retrySessionRestore } = useAuth();

  if (isLoading) {
    return <div className="grid min-h-screen place-items-center text-sm text-slate-600">Restoring session…</div>;
  }
  if (sessionExpired) return <Navigate to="/login" replace />;
  if (sessionError) {
    return (
      <main className="grid min-h-screen place-items-center bg-workspace px-6">
        <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Session unavailable</h1>
          <p role="alert" className="mt-3 text-sm text-rose-700">{sessionError}</p>
          <button
            type="button"
            className="mt-6 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-navy-800"
            onClick={() => void retrySessionRestore()}
          >
            Retry
          </button>
        </section>
      </main>
    );
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
