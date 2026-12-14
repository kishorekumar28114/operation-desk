import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Plus, RefreshCw, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { createIncident, fetchIncidents } from "../api/incidents.js";
import { getApiErrorMessage } from "../utils/apiError.js";

const SEVERITIES = ["Critical", "High", "Medium", "Low"];
const STATUSES = ["Open", "Assigned", "In Progress", "Resolved", "Closed"];
const initialForm = {
  title: "",
  description: "",
  severity: "Medium",
  priority: "Medium",
  category: "",
};

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function IncidentForm({ onCreated, onCancel }) {
  const [form, setForm] = useState(initialForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await createIncident(form);
      onCreated();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to create the incident."));
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <section aria-labelledby="create-incident-heading" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="create-incident-heading" className="text-lg font-semibold text-slate-900">Report an incident</h2>
          <p className="mt-1 text-sm text-slate-500">Provide the details needed to begin response.</p>
        </div>
        <button className="text-sm font-medium text-slate-500 hover:text-slate-800" onClick={onCancel} type="button">Cancel</button>
      </div>
      {errorMessage && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{errorMessage}</p>}
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Title
          <input name="title" required minLength={3} maxLength={200} value={form.title} onChange={updateField}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Description
          <textarea name="description" required minLength={3} maxLength={10000} rows={4} value={form.description} onChange={updateField}
            className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Category
          <input name="category" required minLength={2} maxLength={100} value={form.category} onChange={updateField}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
        </label>
        {["severity", "priority"].map((field) => (
          <label className="block text-sm font-medium capitalize text-slate-700" key={field}>
            {field}
            <select name={field} value={form[field]} onChange={updateField}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100">
              {SEVERITIES.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        ))}
        <div className="flex items-center justify-end gap-3 sm:col-span-2">
          <button className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={onCancel} type="button">Cancel</button>
          <button className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Submitting…" : "Create incident"}
          </button>
        </div>
      </form>
    </section>
  );
}

function IncidentRows({ incidents }) {
  if (!incidents.length) {
    return (
      <div className="px-6 py-14 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-slate-500"><AlertCircle size={20} /></span>
        <h3 className="mt-3 font-semibold text-slate-900">No incidents found</h3>
        <p className="mt-1 text-sm text-slate-500">Try changing your search or filters, or report a new incident.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {incidents.map((incident) => (
        <Link key={incident._id} to={`/incidents/${encodeURIComponent(incident.reference || incident._id)}`}
          className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-indigo-700">{incident.reference}</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                incident.status === "Resolved" || incident.status === "Closed"
                  ? "bg-emerald-50 text-emerald-700"
                  : incident.status === "In Progress" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"
              }`}>{incident.status}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{incident.severity}</span>
            </div>
            <h3 className="mt-2 truncate font-semibold text-slate-900">{incident.title}</h3>
            <p className="mt-1 truncate text-sm text-slate-500">{incident.category} · Reported by {incident.reportedBy?.name || "Unknown"}</p>
          </div>
          <time className="shrink-0 text-sm text-slate-500" dateTime={incident.createdAt}>{formatDate(incident.createdAt)}</time>
        </Link>
      ))}
    </div>
  );
}

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [filters, setFilters] = useState({ search: "", status: "", severity: "", priority: "" });
  const [appliedFilters, setAppliedFilters] = useState({});
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [notice, setNotice] = useState("");

  const loadIncidents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const result = await fetchIncidents({ page, limit: 20, ...appliedFilters });
      setIncidents(result.incidents);
      setPagination(result.pagination);
    } catch (error) {
      setIncidents([]);
      setErrorMessage(getApiErrorMessage(error, "Unable to load incidents."));
    } finally {
      setIsLoading(false);
    }
  }, [appliedFilters, page]);

  useEffect(() => { void loadIncidents(); }, [loadIncidents]);

  function applyFilters(event) {
    event.preventDefault();
    const next = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    setPage(1);
    setAppliedFilters(next);
    setNotice("");
  }

  function handleCreated() {
    setShowCreateForm(false);
    setPage(1);
    setAppliedFilters({});
    setFilters({ search: "", status: "", severity: "", priority: "" });
    setNotice("Incident created successfully.");
  }

  function setFilter(event) {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">Service operations</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Incidents</h1>
          <p className="mt-2 text-sm text-slate-500">Track, search and report operational incidents.</p>
        </div>
        <button className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          onClick={() => { setShowCreateForm((shown) => !shown); setNotice(""); }} type="button">
          <Plus size={17} aria-hidden="true" /> Report incident
        </button>
      </header>

      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {showCreateForm && <IncidentForm onCreated={handleCreated} onCancel={() => setShowCreateForm(false)} />}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <form aria-label="Filter incidents" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,2fr)_repeat(3,minmax(130px,1fr))_auto]" onSubmit={applyFilters}>
          <label className="relative block text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-1">
            <span className="sr-only">Search incidents</span>
            <Search className="absolute left-3 top-3 text-slate-400" size={17} aria-hidden="true" />
            <input aria-label="Search incidents" name="search" placeholder="Search title or description" value={filters.search} onChange={setFilter}
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
          </label>
          {[
            ["status", "All statuses", STATUSES],
            ["severity", "All severities", SEVERITIES],
            ["priority", "All priorities", SEVERITIES],
          ].map(([name, label, values]) => (
            <label className="block text-sm" key={name}>
              <span className="sr-only">{label}</span>
              <select aria-label={label} name={name} value={filters[name]} onChange={setFilter}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100">
                <option value="">{label}</option>
                {values.map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
          ))}
          <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" type="submit">
            <Search size={16} aria-hidden="true" /> Apply
          </button>
        </form>
      </section>

      {errorMessage ? (
        <section className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <p role="alert" className="text-sm text-rose-700">{errorMessage}</p>
          <button className="mt-4 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800" onClick={() => void loadIncidents()} type="button">
            <RefreshCw size={15} aria-hidden="true" /> Try again
          </button>
        </section>
      ) : (
        <section aria-label="Incident results" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="font-semibold text-slate-900">Incident register</h2>
            <span className="text-sm text-slate-500">{pagination.total} total</span>
          </div>
          {isLoading ? (
            <div aria-label="Loading incidents" className="space-y-4 p-6">
              {[0, 1, 2].map((item) => <div className="h-16 animate-pulse rounded-lg bg-slate-100" key={item} />)}
            </div>
          ) : <IncidentRows incidents={incidents} />}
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
