import { useCallback, useEffect, useState } from "react";
import { AlertCircle, FileClock, Plus, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { createChange, fetchChanges } from "../api/changes.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

const STATUSES = ["Submitted", "Under Review", "Approved", "Rejected"];
const initialForm = {
  title: "",
  description: "",
  reason: "",
  riskAssessment: "",
  implementationPlan: "",
  rollbackPlan: "",
  plannedImplementationDate: "",
};
const textFields = [
  ["title", "Title", 3, 200],
  ["description", "Description", 3, 10000],
  ["reason", "Reason for change", 3, 5000],
  ["riskAssessment", "Risk assessment", 3, 10000],
  ["implementationPlan", "Implementation plan", 3, 10000],
  ["rollbackPlan", "Rollback plan", 3, 10000],
];

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function ChangeForm({ onCreated, onCancel }) {
  const [form, setForm] = useState(initialForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await createChange({
        ...form,
        plannedImplementationDate: new Date(form.plannedImplementationDate).toISOString(),
      });
      await onCreated();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to submit the change request."));
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <section aria-labelledby="create-change-heading" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="create-change-heading" className="text-lg font-semibold text-slate-900">Submit a change request</h2>
          <p className="mt-1 text-sm text-slate-500">Document the reason, risks, implementation, and rollback before review.</p>
        </div>
        <button className="text-sm font-medium text-slate-500 hover:text-slate-800" onClick={onCancel} type="button">Cancel</button>
      </div>
      {errorMessage && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{errorMessage}</p>}
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        {textFields.map(([name, label, minLength, maxLength]) => (
          <label className={`block text-sm font-medium text-slate-700 ${name === "title" || name === "description" ? "sm:col-span-2" : ""}`} key={name}>
            {label}
            {name === "title" ? (
              <input name={name} required minLength={minLength} maxLength={maxLength} value={form[name]} onChange={updateField}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
            ) : (
              <textarea name={name} required minLength={minLength} maxLength={maxLength} rows={name === "description" ? 3 : 4} value={form[name]} onChange={updateField}
                className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
            )}
          </label>
        ))}
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Planned implementation date
          <input aria-label="Planned implementation date" name="plannedImplementationDate" type="datetime-local" required value={form.plannedImplementationDate} onChange={updateField}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 sm:max-w-sm" />
        </label>
        <div className="flex items-center justify-end gap-3 sm:col-span-2">
          <button className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={onCancel} type="button">Cancel</button>
          <button className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Submitting…" : "Submit change request"}
          </button>
        </div>
      </form>
    </section>
  );
}

function ChangeRows({ changes, user }) {
  if (!changes.length) {
    return (
      <div className="px-6 py-14 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-slate-500"><AlertCircle size={20} /></span>
        <h3 className="mt-3 font-semibold text-slate-900">No change requests found</h3>
        <p className="mt-1 text-sm text-slate-500">Change requests that match this status will appear here.</p>
      </div>
    );
  }
  return (
    <div className="divide-y divide-slate-100">
      {changes.map((change) => (
        <Link key={change._id} to={`/changes/${encodeURIComponent(change.reference || change._id)}`}
          className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-indigo-700">{change.reference}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{change.status}</span>
            </div>
            <h3 className="mt-2 truncate font-semibold text-slate-900">{change.title}</h3>
            <p className="mt-1 truncate text-sm text-slate-500">
              {user.role === "Admin" || user.role === "Manager"
                ? `Requested by ${change.requestedBy?.name || "Unknown"} · `
                : ""}
              Planned {formatDate(change.plannedImplementationDate)}
            </p>
          </div>
          <time className="shrink-0 text-sm text-slate-500" dateTime={change.createdAt}>{formatDate(change.createdAt)}</time>
        </Link>
      ))}
    </div>
  );
}

export default function ChangesPage() {
  const { user } = useAuth();
  const [changes, setChanges] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [notice, setNotice] = useState("");

  const loadChanges = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const result = await fetchChanges({ page, limit: 20, ...(status ? { status } : {}) });
      setChanges(result.changes);
      setPagination(result.pagination);
    } catch (error) {
      setChanges([]);
      setErrorMessage(getApiErrorMessage(error, "Unable to load change requests."));
    } finally {
      setIsLoading(false);
    }
  }, [page, status]);

  useEffect(() => { void loadChanges(); }, [loadChanges]);

  function applyStatus(event) {
    setStatus(event.target.value);
    setPage(1);
    setNotice("");
  }

  async function handleCreated() {
    setShowCreateForm(false);
    setPage(1);
    setStatus("");
    setNotice("Change request submitted successfully.");
    setIsLoading(true);
    setErrorMessage("");
    try {
      const result = await fetchChanges({ page: 1, limit: 20 });
      setChanges(result.changes);
      setPagination(result.pagination);
    } catch (error) {
      setChanges([]);
      setErrorMessage(getApiErrorMessage(error, "The request was submitted, but the list could not be refreshed."));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">Service governance</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Change requests</h1>
          <p className="mt-2 text-sm text-slate-500">Submit changes with documented risks, plans, and review outcomes.</p>
        </div>
        <button className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          onClick={() => { setShowCreateForm((shown) => !shown); setNotice(""); }} type="button">
          <Plus size={17} aria-hidden="true" /> Submit change
        </button>
      </header>

      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {showCreateForm && <ChangeForm onCreated={handleCreated} onCancel={() => setShowCreateForm(false)} />}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <label className="block max-w-xs text-sm font-medium text-slate-700">
          Filter by status
          <select aria-label="Filter by status" value={status} onChange={applyStatus}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100">
            <option value="">All statuses</option>
            {STATUSES.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
      </section>

      {errorMessage ? (
        <section className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <p role="alert" className="text-sm text-rose-700">{errorMessage}</p>
          <button className="mt-4 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800" onClick={() => void loadChanges()} type="button">
            <RefreshCw size={15} aria-hidden="true" /> Try again
          </button>
        </section>
      ) : (
        <section aria-label="Change request results" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="inline-flex items-center gap-2 font-semibold text-slate-900"><FileClock size={17} aria-hidden="true" /> Change register</h2>
            <span className="text-sm text-slate-500">{pagination.total} total</span>
          </div>
          {isLoading ? (
            <div aria-label="Loading change requests" className="space-y-4 p-6">
              {[0, 1, 2].map((item) => <div className="h-16 animate-pulse rounded-lg bg-slate-100" key={item} />)}
            </div>
          ) : <ChangeRows changes={changes} user={user} />}
          {!isLoading && pagination.pages > 0 && (
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-slate-500">Page {pagination.page} of {pagination.pages}</p>
              <div className="flex gap-2">
                <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page <= 1 || isLoading} onClick={() => setPage((current) => current - 1)} type="button">Previous</button>
                <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page >= pagination.pages || isLoading} onClick={() => setPage((current) => current + 1)} type="button">Next</button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
