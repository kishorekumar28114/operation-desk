import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw, Search, ShieldAlert, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchUsers } from "../api/users.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

const ROLES = ["Admin", "Manager", "Developer"];
const ROLE_STYLES = {
  Admin: "bg-indigo-50 text-indigo-700",
  Manager: "bg-blue-50 text-blue-700",
  Developer: "bg-slate-100 text-slate-700",
};

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function entityId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function UserRows({ users, hasActiveFilter, onClearFilters }) {
  if (!users.length) {
    return (
      <div className="px-6 py-14 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-slate-500">
          <AlertCircle size={20} />
        </span>
        <h3 className="mt-3 font-semibold text-slate-900">
          {hasActiveFilter ? "No matching users on this page" : "No users found"}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          {hasActiveFilter
            ? "Try adjusting your search text or role filter, or inspect another page."
            : "Registered accounts will appear here once created."}
        </p>
        {hasActiveFilter && (
          <button
            className="mt-4 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            onClick={onClearFilters}
            type="button"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {users.map((account) => {
        const id = entityId(account);
        return (
          <Link
            key={id}
            to={`/users/${encodeURIComponent(id)}`}
            className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-semibold text-slate-900">{account.name}</h3>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${ROLE_STYLES[account.role] || "bg-slate-100 text-slate-700"}`}>
                  {account.role}
                </span>
              </div>
              <p className="mt-1 truncate text-sm text-slate-500">{account.email}</p>
            </div>
            {account.createdAt && (
              <time className="shrink-0 text-sm text-slate-500" dateTime={account.createdAt}>
                Joined {formatDate(account.createdAt)}
              </time>
            )}
          </Link>
        );
      })}
    </div>
  );
}

export default function UsersPage() {
  const { user } = useAuth();
  const canManageDirectory = user.role === "Admin" || user.role === "Manager";
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [isLoading, setIsLoading] = useState(canManageDirectory);
  const [errorMessage, setErrorMessage] = useState("");

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const result = await fetchUsers({ page, limit: 20 });
      setUsers(result.users);
      setPagination(result.pagination);
    } catch (error) {
      setUsers([]);
      setErrorMessage(getApiErrorMessage(error, "Unable to load users."));
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    if (canManageDirectory) void loadUsers();
  }, [canManageDirectory, loadUsers]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((account) => {
      if (roleFilter && account.role !== roleFilter) return false;
      if (!term) return true;
      return (
        account.name?.toLowerCase().includes(term) ||
        account.email?.toLowerCase().includes(term)
      );
    });
  }, [users, search, roleFilter]);

  if (!canManageDirectory) {
    const ownId = entityId(user);
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-50 text-amber-700">
          <ShieldAlert size={22} />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">User directory restricted</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          User directory listing is available to Admins and Managers. API permissions remain enforced by the server.
        </p>
        {ownId && (
          <Link
            to={`/users/${encodeURIComponent(ownId)}`}
            className="mt-6 inline-flex items-center rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          >
            View my profile
          </Link>
        )}
      </section>
    );
  }

  const hasActiveFilter = Boolean(search.trim() || roleFilter);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">Access control</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Users</h1>
          <p className="mt-2 text-sm text-slate-500">
            Browse workspace accounts, inspect details, and manage roles when authorized.
          </p>
        </div>
      </header>

      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 sm:p-5">
        <label className="block text-sm font-medium text-slate-700">
          Search current page
          <div className="relative mt-1.5">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              aria-label="Search users"
              type="search"
              placeholder="Filter by name or email…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
          </div>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Filter by role
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="">All roles</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>
        </label>
      </section>

      {errorMessage ? (
        <section className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <p role="alert" className="text-sm text-rose-700">{errorMessage}</p>
          <button
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
            onClick={() => void loadUsers()}
            type="button"
          >
            <RefreshCw size={15} aria-hidden="true" /> Try again
          </button>
        </section>
      ) : (
        <section aria-label="User directory results" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="inline-flex items-center gap-2 font-semibold text-slate-900">
              <Users size={17} aria-hidden="true" /> Workspace directory
            </h2>
            <span className="text-sm text-slate-500">
              {hasActiveFilter
                ? `${filteredUsers.length} matching on page (${pagination.total} total)`
                : `${pagination.total} total`}
            </span>
          </div>
          {isLoading ? (
            <div aria-label="Loading users" className="space-y-4 p-6">
              {[0, 1, 2].map((item) => <div className="h-16 animate-pulse rounded-lg bg-slate-100" key={item} />)}
            </div>
          ) : (
            <UserRows
              users={filteredUsers}
              hasActiveFilter={hasActiveFilter}
              onClearFilters={() => {
                setSearch("");
                setRoleFilter("");
              }}
            />
          )}
          {!isLoading && pagination.pages > 0 && (
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-slate-500">Page {pagination.page} of {pagination.pages}</p>
              <div className="flex gap-2">
                <button
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((current) => current - 1)}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page >= pagination.pages || isLoading}
                  onClick={() => setPage((current) => current + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
