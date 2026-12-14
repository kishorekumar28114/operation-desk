import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, FileClock, RefreshCw, ShieldAlert } from "lucide-react";
import { fetchAuditLogs } from "../api/auditLogs.js";
import { fetchUsers } from "../api/users.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

const ACTIONS = [
  "INITIAL_ADMIN_PROMOTED",
  "USER_REGISTERED",
  "USER_ROLE_CHANGED",
  "INCIDENT_CREATED",
  "INCIDENT_UPDATED",
  "INCIDENT_ASSIGNED",
  "INCIDENT_STATUS_CHANGED",
  "INCIDENT_RESOLVED",
  "INCIDENT_CLOSED",
  "INCIDENT_COMMENT_ADDED",
  "CHANGE_REQUEST_SUBMITTED",
  "CHANGE_REVIEW_STARTED",
  "CHANGE_APPROVED",
  "CHANGE_REJECTED",
];

const ENTITY_TYPES = ["User", "Incident", "ChangeRequest"];
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function formatDateTime(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function entityId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function buildAuditParams({ page, action, entityType, actor, entityIdFilter, from, to }) {
  const params = { page, limit: 20 };
  if (action) params.action = action;
  if (entityType) params.entityType = entityType;
  if (actor) params.actor = actor;
  if (entityIdFilter.trim()) params.entityId = entityIdFilter.trim();
  if (from) params.from = new Date(`${from}T00:00:00.000Z`).toISOString();
  if (to) params.to = new Date(`${to}T23:59:59.999Z`).toISOString();
  return params;
}

function AuditRows({ logs, expandedId, onToggle }) {
  if (!logs.length) {
    return (
      <div className="px-6 py-14 text-center">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-slate-500">
          <AlertCircle size={20} />
        </span>
        <h3 className="mt-3 font-semibold text-slate-900">No audit logs found</h3>
        <p className="mt-1 text-sm text-slate-500">
          Audit entries matching the current filters will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {logs.map((log) => {
        const id = entityId(log);
        const isExpanded = expandedId === id;
        const actorLabel = log.actor
          ? `${log.actor.name} (${log.actor.email}) · ${log.actor.role}`
          : "System";

        return (
          <article key={id} className="px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-indigo-700">{log.action}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {log.entityType}
                  </span>
                  {log.entityId && (
                    <span className="font-mono text-xs text-slate-500">Target {log.entityId}</span>
                  )}
                </div>
                <p className="mt-1.5 truncate text-sm text-slate-700">Actor: {actorLabel}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <time className="text-sm text-slate-500" dateTime={log.createdAt}>
                  {formatDateTime(log.createdAt)}
                </time>
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => onToggle(isExpanded ? "" : id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {isExpanded ? (
                    <>
                      Hide details <ChevronUp size={14} aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      View details <ChevronDown size={14} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {isExpanded && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <dl className="grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold uppercase tracking-wide text-slate-500">Audit event ID</dt>
                    <dd className="mt-1 font-mono text-slate-800">{id}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wide text-slate-500">Timestamp</dt>
                    <dd className="mt-1 font-mono text-slate-800">{log.createdAt}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wide text-slate-500">Actor ID</dt>
                    <dd className="mt-1 font-mono text-slate-800">{entityId(log.actor) || "System"}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wide text-slate-500">Entity ID</dt>
                    <dd className="mt-1 font-mono text-slate-800">{log.entityId || "Not applicable"}</dd>
                  </div>
                </dl>
                <div className="mt-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Metadata</h4>
                  <pre className="mt-1.5 overflow-x-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800">
                    {JSON.stringify(log.details ?? {}, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

export default function AuditLogsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === "Admin";

  const [logs, setLogs] = useState([]);
  const [actors, setActors] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [page, setPage] = useState(1);

  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [actor, setActor] = useState("");
  const [entityIdFilter, setEntityIdFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expandedId, setExpandedId] = useState("");

  const [isLoading, setIsLoading] = useState(isAdmin);
  const [filterError, setFilterError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const loadLogs = useCallback(async () => {
    const trimmedEntityId = entityIdFilter.trim();
    if (trimmedEntityId && !OBJECT_ID_PATTERN.test(trimmedEntityId)) {
      setFilterError("Entity ID filter must be a 24-character hexadecimal ID.");
      setIsLoading(false);
      return;
    }
    if (from && to && from > to) {
      setFilterError("Start date must be earlier than or equal to end date.");
      setIsLoading(false);
      return;
    }

    setFilterError("");
    setIsLoading(true);
    setErrorMessage("");
    try {
      const params = buildAuditParams({ page, action, entityType, actor, entityIdFilter, from, to });
      const result = await fetchAuditLogs(params);
      setLogs(result.logs);
      setPagination(result.pagination);
    } catch (error) {
      setLogs([]);
      setErrorMessage(getApiErrorMessage(error, "Unable to load audit logs."));
    } finally {
      setIsLoading(false);
    }
  }, [page, action, entityType, actor, entityIdFilter, from, to]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadLogs();
  }, [isAdmin, loadLogs]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    fetchUsers({ limit: 100 })
      .then((result) => {
        if (active) setActors(result.users || []);
      })
      .catch(() => {
        if (active) setActors([]);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-50 text-amber-700">
          <ShieldAlert size={22} />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">Audit logs restricted</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Audit logs are available only to Administrators. API permissions remain enforced by the server.
        </p>
      </section>
    );
  }

  function clearFilters() {
    setAction("");
    setEntityType("");
    setActor("");
    setEntityIdFilter("");
    setFrom("");
    setTo("");
    setFilterError("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">Compliance &amp; traceability</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Audit logs</h1>
          <p className="mt-2 text-sm text-slate-500">
            Immutable, read-only record of security and operational events across OpsDesk.
          </p>
        </div>
        <button
          type="button"
          onClick={clearFilters}
          className="self-start rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:self-auto"
        >
          Reset filters
        </button>
      </header>

      <section aria-label="Audit log filters" className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
        <label className="block text-sm font-medium text-slate-700">
          Action
          <select
            aria-label="Filter by action"
            value={action}
            onChange={(event) => {
              setAction(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="">All actions</option>
            {ACTIONS.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Entity type
          <select
            aria-label="Filter by entity type"
            value={entityType}
            onChange={(event) => {
              setEntityType(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="">All entity types</option>
            {ENTITY_TYPES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Actor
          <select
            aria-label="Filter by actor"
            value={actor}
            onChange={(event) => {
              setActor(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="">All actors</option>
            {actors.map((account) => {
              const id = entityId(account);
              return (
                <option key={id} value={id}>
                  {account.name} ({account.role})
                </option>
              );
            })}
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Entity ID
          <input
            aria-label="Filter by entity ID"
            type="text"
            placeholder="24-char ObjectId"
            value={entityIdFilter}
            onChange={(event) => {
              setEntityIdFilter(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          From date
          <input
            aria-label="From date"
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          To date
          <input
            aria-label="To date"
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
        </label>
      </section>

      {filterError && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {filterError}
        </p>
      )}

      {errorMessage ? (
        <section className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <p role="alert" className="text-sm text-rose-700">{errorMessage}</p>
          <button
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
            onClick={() => void loadLogs()}
            type="button"
          >
            <RefreshCw size={15} aria-hidden="true" /> Try again
          </button>
        </section>
      ) : (
        <section aria-label="Audit log results" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="inline-flex items-center gap-2 font-semibold text-slate-900">
              <FileClock size={17} aria-hidden="true" /> Event stream
            </h2>
            <span className="text-sm text-slate-500">{pagination.total} total</span>
          </div>
          {isLoading ? (
            <div aria-label="Loading audit logs" className="space-y-4 p-6">
              {[0, 1, 2].map((item) => <div className="h-16 animate-pulse rounded-lg bg-slate-100" key={item} />)}
            </div>
          ) : (
            <AuditRows logs={logs} expandedId={expandedId} onToggle={setExpandedId} />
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
