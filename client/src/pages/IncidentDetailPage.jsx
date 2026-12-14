import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, RefreshCw, ShieldAlert } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  assignIncident,
  createIncidentComment,
  fetchIncident,
  fetchIncidentComments,
  fetchUsers,
  updateIncident,
  updateIncidentStatus,
} from "../api/incidents.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

const SEVERITIES = ["Critical", "High", "Medium", "Low"];
const TRANSITIONS = {
  Open: ["Assigned"],
  Assigned: ["In Progress"],
  "In Progress": ["Resolved"],
  Resolved: ["Closed"],
  Closed: [],
};
const editableFields = ["title", "description", "category", "severity", "priority"];

function entityId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function IncidentDetailPage() {
  const { incidentId } = useParams();
  const { user } = useAuth();
  const isOverseer = user.role === "Admin" || user.role === "Manager";
  const [incident, setIncident] = useState(null);
  const [comments, setComments] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [assigneeError, setAssigneeError] = useState("");
  const [notice, setNotice] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [assigneeId, setAssigneeId] = useState("");
  const [resolutionDetails, setResolutionDetails] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadDetails = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [nextIncident, nextComments] = await Promise.all([
        fetchIncident(incidentId),
        fetchIncidentComments(incidentId),
      ]);
      setIncident(nextIncident);
      setComments(nextComments);
      setEditForm(Object.fromEntries(editableFields.map((field) => [field, nextIncident[field] || ""])));
      setAssigneeId(entityId(nextIncident.assignedTo));
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load this incident."));
    } finally {
      setIsLoading(false);
    }
  }, [incidentId]);

  useEffect(() => { void loadDetails(); }, [loadDetails]);

  const canEdit = useMemo(() => Boolean(
    incident && (isOverseer || (
      user.role === "Developer" && entityId(incident.assignedTo) === entityId(user)
    )),
  ), [incident, isOverseer, user]);
  const canChangeStatus = canEdit;
  const canAssign = isOverseer && incident && ["Open", "Assigned"].includes(incident.status);
  const nextStatuses = incident ? TRANSITIONS[incident.status] : [];

  useEffect(() => {
    if (!canAssign) {
      setAssignees([]);
      setAssigneeError("");
      return;
    }
    let active = true;
    async function loadAssignees() {
      setAssigneeError("");
      try {
        const firstPage = await fetchUsers({ page: 1, limit: 100 });
        const pages = await Promise.all(
          Array.from({ length: Math.max(0, firstPage.pagination.pages - 1) }, (_, index) =>
            fetchUsers({ page: index + 2, limit: 100 })),
        );
        if (active) {
          setAssignees([...firstPage.users, ...pages.flatMap((pageResult) => pageResult.users)]
            .filter((candidate) => candidate.role === "Developer"));
        }
      } catch (error) {
        if (active) setAssigneeError(getApiErrorMessage(error, "Unable to load eligible Developers."));
      }
    }
    void loadAssignees();
    return () => { active = false; };
  }, [canAssign]);

  async function runAction(action, successMessage) {
    setActionError("");
    setNotice("");
    setIsSaving(true);
    try {
      await action();
      await loadDetails();
      setNotice(successMessage);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to complete this incident action."));
    } finally {
      setIsSaving(false);
    }
  }

  function handleEditSubmit(event) {
    event.preventDefault();
    void runAction(async () => {
      await updateIncident(incidentId, editForm);
      setIsEditing(false);
    }, "Incident details saved.");
  }

  function handleAssignment(event) {
    event.preventDefault();
    if (!assigneeId) return;
    void runAction(() => assignIncident(incidentId, assigneeId), "Incident assigned.");
  }

  function handleStatusChange(status) {
    const details = { status };
    if (status === "Resolved") details.resolutionDetails = resolutionDetails;
    void runAction(async () => {
      await updateIncidentStatus(incidentId, details);
      if (status === "Resolved") setResolutionDetails("");
    }, `Incident status changed to ${status}.`);
  }

  function handleCommentSubmit(event) {
    event.preventDefault();
    const body = commentBody.trim();
    if (!body) return;
    void runAction(async () => {
      await createIncidentComment(incidentId, body);
      setCommentBody("");
    }, "Comment added.");
  }

  if (isLoading) {
    return <div aria-label="Loading incident" className="space-y-4">
      <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
      <div className="h-48 animate-pulse rounded-xl bg-white" />
      <div className="h-36 animate-pulse rounded-xl bg-white" />
    </div>;
  }

  if (errorMessage || !incident) {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-700"><ShieldAlert size={22} /></span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">Incident unavailable</h1>
        <p role="alert" className="mt-2 text-sm leading-6 text-slate-600">{errorMessage || "Incident not found."}</p>
        <button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          onClick={() => void loadDetails()} type="button"><RefreshCw size={15} /> Try again</button>
        <Link className="mt-4 block text-sm font-medium text-indigo-700 hover:text-indigo-800" to="/incidents">Back to incidents</Link>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to="/incidents" className="inline-flex items-center gap-2 text-sm font-medium text-indigo-700 hover:text-indigo-800">
        <ArrowLeft size={16} aria-hidden="true" /> Back to incidents
      </Link>

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="font-mono text-sm font-semibold text-indigo-700">{incident.reference}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">{incident.title}</h1>
          <p className="mt-2 text-sm text-slate-500">Reported {formatDate(incident.createdAt)} by {incident.reportedBy?.name || "Unknown"}</p>
        </div>
        <span className="w-fit rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">{incident.status}</span>
      </header>

      {(actionError || notice) && (
        <p role={actionError ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${
          actionError ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"
        }`}>{actionError || notice}</p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Incident details</h2>
            <p className="mt-1 text-sm text-slate-500">Current impact and response ownership.</p>
          </div>
          {canEdit && !isEditing && <button className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            onClick={() => setIsEditing(true)} type="button">Edit details</button>}
        </div>
        {isEditing ? (
          <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={handleEditSubmit}>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Title
              <input required minLength={3} maxLength={200} value={editForm.title} onChange={(event) => setEditForm({ ...editForm, title: event.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description
              <textarea required minLength={3} maxLength={10000} rows={4} value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
            </label>
            <label className="text-sm font-medium text-slate-700">Category
              <input required minLength={2} maxLength={100} value={editForm.category} onChange={(event) => setEditForm({ ...editForm, category: event.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
            </label>
            {["severity", "priority"].map((field) => (
              <label className="text-sm font-medium capitalize text-slate-700" key={field}>{field}
                <select value={editForm[field]} onChange={(event) => setEditForm({ ...editForm, [field]: event.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
                  {SEVERITIES.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
            ))}
            <div className="flex justify-end gap-3 sm:col-span-2">
              <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700" onClick={() => setIsEditing(false)} type="button">Cancel</button>
              <button className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={isSaving} type="submit">{isSaving ? "Saving…" : "Save changes"}</button>
            </div>
          </form>
        ) : (
          <>
            <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-700">{incident.description}</p>
            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <Detail label="Category" value={incident.category} />
              <Detail label="Severity" value={incident.severity} />
              <Detail label="Priority" value={incident.priority} />
              <Detail label="Assigned to" value={incident.assignedTo?.name || "Unassigned"} />
            </dl>
            {incident.resolutionDetails && (
              <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <h3 className="text-sm font-semibold text-emerald-900">Resolution details</h3>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-emerald-800">{incident.resolutionDetails}</p>
              </div>
            )}
          </>
        )}
      </section>

      {canAssign && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Assignment</h2>
          <p className="mt-1 text-sm text-slate-500">Choose an existing Developer account.</p>
          {assigneeError && <p role="alert" className="mt-3 text-sm text-rose-700">{assigneeError}</p>}
          <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={handleAssignment}>
            <select aria-label="Assign to Developer" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm" required>
              <option value="">Select a Developer</option>
              {assignees.map((candidate) => <option key={candidate._id} value={candidate._id}>{candidate.name} · {candidate.email}</option>)}
            </select>
            <button className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" disabled={isSaving || assignees.length === 0} type="submit">Assign incident</button>
          </form>
          {assignees.length === 0 && !assigneeError && <p className="mt-2 text-sm text-slate-500">No eligible Developers are available.</p>}
        </section>
      )}

      {canChangeStatus && nextStatuses.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Workflow</h2>
          <p className="mt-1 text-sm text-slate-500">Only the next permitted status transition is available.</p>
          {nextStatuses.map((status) => (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" key={status}>
              {status === "Resolved" && (
                <label className="min-w-0 flex-1 text-sm font-medium text-slate-700">Resolution details
                  <textarea required minLength={3} maxLength={10000} rows={3} value={resolutionDetails} onChange={(event) => setResolutionDetails(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
                </label>
              )}
              <button className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                disabled={isSaving || (status === "Resolved" && resolutionDetails.trim().length < 3)}
                onClick={() => handleStatusChange(status)} type="button">Move to {status}</button>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Comments</h2>
          <p className="mt-1 text-sm text-slate-500">Keep response context with the incident.</p>
        </div>
        <form className="mt-4" onSubmit={handleCommentSubmit}>
          <label className="sr-only" htmlFor="incident-comment">Add a comment</label>
          <textarea id="incident-comment" required maxLength={5000} rows={3} value={commentBody} onChange={(event) => setCommentBody(event.target.value)}
            placeholder="Write an update or add relevant context…"
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" />
          <div className="mt-2 flex justify-end">
            <button className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60" disabled={isSaving || !commentBody.trim()} type="submit">Add comment</button>
          </div>
        </form>
        <div className="mt-5 space-y-4">
          {comments.length === 0 ? <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No comments yet.</p> : comments.map((comment) => (
            <article className="rounded-lg bg-slate-50 p-4" key={comment._id}>
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                <p className="text-sm font-semibold text-slate-900">{comment.author?.name || "OpsDesk user"}</p>
                <time className="text-xs text-slate-500" dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{comment.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function Detail({ label, value }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{value}</dd></div>;
}
