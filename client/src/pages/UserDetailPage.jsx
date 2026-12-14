import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, RefreshCw, ShieldAlert } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { changeUserRole, fetchUser, updateUserProfile } from "../api/users.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

const ROLES = ["Admin", "Manager", "Developer"];

function entityId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function formatDate(value) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function UserDetailPage() {
  const { userId } = useParams();
  const { user: currentUser, updateSessionUser } = useAuth();
  const [account, setAccount] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [roleValue, setRoleValue] = useState("Developer");
  const [isSavingRole, setIsSavingRole] = useState(false);
  const [roleNotice, setRoleNotice] = useState("");
  const [roleError, setRoleError] = useState("");

  const [profileForm, setProfileForm] = useState({ name: "", email: "" });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [profileError, setProfileError] = useState("");

  const loadAccount = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const loaded = await fetchUser(userId);
      setAccount(loaded);
      setRoleValue(loaded.role);
      setProfileForm({ name: loaded.name || "", email: loaded.email || "" });
    } catch (error) {
      setAccount(null);
      setErrorMessage(getApiErrorMessage(error, "Unable to load this user account."));
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  async function handleRoleSubmit(event) {
    event.preventDefault();
    setRoleError("");
    setRoleNotice("");
    setIsSavingRole(true);
    try {
      const updated = await changeUserRole(userId, roleValue);
      setAccount(updated);
      setRoleValue(updated.role);
      setRoleNotice(`Role updated to ${updated.role}.`);
    } catch (error) {
      setRoleError(getApiErrorMessage(error, "Unable to update the user's role."));
    } finally {
      setIsSavingRole(false);
    }
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileError("");
    setProfileNotice("");

    const trimmedName = profileForm.name.trim();
    const trimmedEmail = profileForm.email.trim().toLowerCase();
    const updates = {};
    if (trimmedName && trimmedName !== account.name) updates.name = trimmedName;
    if (trimmedEmail && trimmedEmail !== account.email) updates.email = trimmedEmail;

    if (!Object.keys(updates).length) {
      setProfileError("Update your name or email before saving.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await updateUserProfile(userId, updates);
      setAccount(updated);
      setProfileForm({ name: updated.name || "", email: updated.email || "" });
      updateSessionUser(updated);
      setProfileNotice("Profile updated.");
    } catch (error) {
      setProfileError(getApiErrorMessage(error, "Unable to update your profile."));
    } finally {
      setIsSavingProfile(false);
    }
  }

  if (isLoading) {
    return (
      <div aria-label="Loading user" className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-56 animate-pulse rounded-xl bg-white" />
      </div>
    );
  }

  if (errorMessage) {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-700">
          <ShieldAlert size={22} />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">User unavailable</h1>
        <p role="alert" className="mt-2 text-sm text-rose-700">{errorMessage}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
            onClick={() => void loadAccount()}
            type="button"
          >
            <RefreshCw size={15} aria-hidden="true" /> Try again
          </button>
          <Link
            to={currentUser.role === "Developer" ? "/" : "/users"}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {currentUser.role === "Developer" ? "Back to dashboard" : "Back to users"}
          </Link>
        </div>
      </section>
    );
  }

  const isOwnProfile = entityId(account) === entityId(currentUser);
  const canChangeRole = currentUser.role === "Admin" && !isOwnProfile;

  return (
    <div className="space-y-6">
      <Link
        to={currentUser.role === "Developer" ? "/" : "/users"}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {currentUser.role === "Developer" ? "Back to dashboard" : "Back to users"}
      </Link>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="font-mono text-xs font-semibold text-indigo-700">{entityId(account)}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{account.name}</h1>
            <p className="mt-1 text-sm text-slate-500">{account.email}</p>
          </div>
          <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
            {account.role}
          </span>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account created</dt>
            <dd className="mt-1.5 text-sm text-slate-800">{formatDate(account.createdAt)}</dd>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Last updated</dt>
            <dd className="mt-1.5 text-sm text-slate-800">{formatDate(account.updatedAt)}</dd>
          </div>
        </dl>
      </section>

      {currentUser.role === "Admin" && (
        <section aria-labelledby="role-management-heading" className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 id="role-management-heading" className="text-lg font-semibold text-slate-900">Role assignment</h2>
          {canChangeRole ? (
            <form className="mt-4 space-y-4" onSubmit={handleRoleSubmit}>
              {roleNotice && (
                <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  {roleNotice}
                </p>
              )}
              {roleError && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  {roleError}
                </p>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="block flex-1 text-sm font-medium text-slate-700 sm:max-w-xs">
                  Assigned role
                  <select
                    aria-label="Assigned role"
                    value={roleValue}
                    onChange={(event) => setRoleValue(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  >
                    {ROLES.map((role) => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={isSavingRole || roleValue === account.role}
                  className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSavingRole ? "Updating…" : "Update role"}
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              Administrators cannot change their own role.
            </p>
          )}
        </section>
      )}

      {isOwnProfile && (
        <section aria-labelledby="profile-settings-heading" className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 id="profile-settings-heading" className="text-lg font-semibold text-slate-900">Profile details</h2>
          <p className="mt-1 text-sm text-slate-500">Update your display name or email address.</p>
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleProfileSubmit}>
            {profileNotice && (
              <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 sm:col-span-2">
                {profileNotice}
              </p>
            )}
            {profileError && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:col-span-2">
                {profileError}
              </p>
            )}
            <label className="block text-sm font-medium text-slate-700">
              Full name
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                value={profileForm.name}
                onChange={(event) => setProfileForm((current) => ({ ...current, name: event.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Email address
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                value={profileForm.email}
                onChange={(event) => setProfileForm((current) => ({ ...current, email: event.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </label>
            <div className="flex justify-end sm:col-span-2">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingProfile ? "Saving…" : "Save profile"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
