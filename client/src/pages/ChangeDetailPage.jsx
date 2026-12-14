import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, RefreshCw, ShieldAlert } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { fetchChange, fetchChangeHistory, reviewChange } from "../api/changes.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

function entityId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function Field({ label, children }) {
  return (
    <section className="rounded-lg border border-slate-100 bg-slate-50 p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</h3>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-800">{children || "Not provided"}</p>
    </section>
  );
}

export default function ChangeDetailPage() {
  const { changeId } = useParams();
  const { user } = useAuth();
  const isReviewer = user.role === "Admin" || user.role === "Manager";
  const [change, setChange] = useState(null);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [comments, setComments] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);

  const loadDetails = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [nextChange, nextHistory] = await Promise.all([
        fetchChange(changeId),
        fetchChangeHistory(changeId),
      ]);
      setChange(nextChange);
      setHistory(nextHistory);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load this change request."));
    } finally {
      setIsLoading(false);
    }
  }, [changeId]);

  useEffect(() => { void loadDetails(); }, [loadDetails]);

  const isRequester = useMemo(
    () => Boolean(change && entityId(change.requestedBy) === entityId(user)),
    [change, user],
  );
  const canReview = isReviewer && !isRequester;
  const reviewAction = change?.status === "Submitted"
    ? { status: "Under Review", label: "Start review" }
    : change?.status === "Under Review" ? null : null;
  const canDecide = change?.status === "Under Review";

  async function submitReview(status) {
    setActionError("");
    setNotice("");
    setIsReviewing(true);
    try {
      await reviewChange(changeId, status === "Rejected"
        ? { status, rejectionReason }
        : { status, comments });
      if (status === "Rejected") setRejectionReason("");
      setComments("");
      await loadDetails();
      setNotice(status === "Under Review" ? "Review started." : `Change request ${status.toLowerCase()}.`);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Unable to submit the review."));
    } finally {
      setIsReviewing(false);
    }
  }

  if (isLoading) {
    return <div aria-label="Loading change request" className="space-y-4">
      <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
      <div className="h-48 animate-pulse rounded-xl bg-white" />
      <div className="h-36 animate-pulse rounded-xl bg-white" />
    </div>;
  }

  if (errorMessage || !change) {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-700"><ShieldAlert size={22} /></span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">Change request unavailable</h1>
        <p role="alert" className="mt-2 text-sm leading-6 text-slate-600">{errorMessage || "Change request not found."}</p>
        <button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          onClick={() => void loadDetails()} type="button"><RefreshCw size={15} /> Try again</button>
        <Link className="mt-4 block text-sm font-medium text-indigo-700 hover:text-indigo-800" to="/changes">Back to change requests</Link>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to="/changes" className="inline-flex items-center gap-2 text-sm font-medium text-indigo-700 hover:text-indigo-800">
        <ArrowLeft size={16} aria-hidden="true" /> Back to change requests
      </Link>

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="font-mono text-sm font-semibold text-indigo-700">{change.reference}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">{change.title}</h1>
          <p className="mt-2 text-sm text-slate-500">Requested {formatDate(change.createdAt)} by {change.requestedBy?.name || "You"}</p>
        </div>
        <span className="w-fit rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">{change.status}</span>
      </header>

      {(actionError || notice) && (
        <p role={actionError ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${
          actionError ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"
        }`}>{actionError || notice}</p>
      )}

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Request details</h2>
          <p className="mt-1 text-sm text-slate-500">Review the business reason, risks, and planned safeguards.</p>
        </div>
        <Field label="Description">{change.description}</Field>
        <Field label="Reason for change">{change.reason}</Field>
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Risk assessment">{change.riskAssessment}</Field>
          <Field label="Planned implementation date">{formatDate(change.plannedImplementationDate)}</Field>
          <Field label="Implementation plan">{change.implementationPlan}</Field>
          <Field label="Rollback plan">{change.rollbackPlan}</Field>
        </div>
        {change.reviewer && (
          <dl className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Latest reviewer</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{change.reviewer.name}</dd></div>
            <div><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Latest review note</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{change.reviewComments || "No review note provided."}</dd></div>
          </dl>
        )}
      </section>

      {isRequester && isReviewer && !["Approved", "Rejected"].includes(change.status) && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You submitted this request and cannot review or approve your own change.
        </p>
      )}

      {canReview && reviewAction && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Review workflow</h2>
          <p className="mt-1 text-sm text-slate-500">A submitted request must enter review before a decision can be recorded.</p>
          <label className="mt-4 block text-sm font-medium text-slate-700">
            Review comments (optional)
            <textarea maxLength={5000} rows={3} value={comments} onChange={(event) => setComments(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <button className="mt-4 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            disabled={isReviewing} onClick={() => void submitReview(reviewAction.status)} type="button">
            {isReviewing ? "Submitting…" : reviewAction.label}
          </button>
        </section>
      )}

      {canReview && canDecide && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-slate-900">Review decision</h2>
          <p className="mt-1 text-sm text-slate-500">Record an approval or a rejection with a reason.</p>
          <label className="mt-4 block text-sm font-medium text-slate-700">
            Review comments (optional)
            <textarea maxLength={5000} rows={3} value={comments} onChange={(event) => setComments(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="mt-4 block text-sm font-medium text-slate-700">
            Rejection reason (required to reject)
            <textarea required minLength={3} maxLength={5000} rows={3} value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              disabled={isReviewing} onClick={() => void submitReview("Approved")} type="button">
              {isReviewing ? "Submitting…" : "Approve request"}
            </button>
            <button className="rounded-lg bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              disabled={isReviewing || rejectionReason.trim().length < 3} onClick={() => void submitReview("Rejected")} type="button">
              {isReviewing ? "Submitting…" : "Reject request"}
            </button>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Review history</h2>
          <p className="mt-1 text-sm text-slate-500">Recorded review steps returned by the backend.</p>
        </div>
        {history.length === 0 ? (
          <p className="mt-4 rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No review history yet.</p>
        ) : (
          <ol className="mt-5 space-y-4">
            {history.map((entry, index) => (
              <li className="relative border-l-2 border-indigo-100 pl-5" key={`${entry.status}-${entry.createdAt}-${index}`}>
                <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white bg-indigo-600" />
                <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
                  <p className="text-sm font-semibold text-slate-900">{entry.status}</p>
                  <time className="text-xs text-slate-500" dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
                </div>
                <p className="mt-1 text-xs text-slate-500">Reviewer ID: {entityId(entry.reviewer)}</p>
                {entry.comments && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{entry.comments}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
