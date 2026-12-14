import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock3,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { fetchDashboardSummary } from "../api/dashboard.js";
import ChartCard from "../components/ChartCard.jsx";
import DashboardSkeleton from "../components/DashboardSkeleton.jsx";
import StatCard from "../components/StatCard.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../utils/apiError.js";

const SEVERITY_COLORS = {
  Critical: "#dc2626",
  High: "#ea580c",
  Medium: "#d97706",
  Low: "#16a34a",
};
const STATUS_COLORS = ["#4f46e5", "#2563eb", "#d97706", "#059669", "#64748b"];
const CHANGE_COLORS = ["#2563eb", "#d97706", "#059669", "#dc2626"];

function sumDistribution(rows = []) {
  return rows.reduce((sum, item) => sum + item.count, 0);
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      setSummary(await fetchDashboardSummary());
    } catch (error) {
      setSummary(null);
      setErrorMessage(getApiErrorMessage(error, "Unable to load dashboard data."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user.role === "Admin" || user.role === "Manager") void loadSummary();
  }, [loadSummary, user.role]);

  if (user.role === "Developer") {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-50 text-amber-700">
          <ShieldAlert size={22} />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">Dashboard access restricted</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Dashboard summaries are available to Admins and Managers. API permissions remain enforced by the server.
        </p>
      </section>
    );
  }

  if (isLoading) return <DashboardSkeleton />;
  if (errorMessage) {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-700">
          <ShieldAlert size={22} />
        </span>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">Dashboard unavailable</h1>
        <p role="alert" className="mt-2 text-sm leading-6 text-slate-600">{errorMessage}</p>
        <button
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
          onClick={() => void loadSummary()}
          type="button"
        >
          <RefreshCw size={16} aria-hidden="true" /> Try again
        </button>
      </section>
    );
  }

  const incidents = summary.incidents;
  const changes = summary.changes;

  return (
    <div className="space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">Operations overview</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-2 text-sm text-slate-500">A live summary of incident response and change activity.</p>
        </div>
        <p className="text-xs text-slate-500">Data is calculated from current backend records</p>
      </header>

      <section aria-label="Incident statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total incidents" value={incidents.total} detail="All recorded incidents" icon={ClipboardList} tone="indigo" />
        <StatCard label="Open" value={incidents.open} detail="Awaiting assignment" icon={Clock3} tone="blue" />
        <StatCard label="In progress" value={incidents.inProgress} detail="Currently being worked" icon={Activity} tone="amber" />
        <StatCard label="Resolved" value={incidents.resolved} detail="Resolution recorded" icon={CheckCircle2} tone="emerald" />
        <StatCard label="Critical severity" value={incidents.critical} detail="Across all incident statuses" icon={AlertTriangle} tone="rose" />
      </section>

      <section aria-label="Change request statistics" className="grid gap-4 sm:grid-cols-2">
        <StatCard label="Change requests" value={changes.total} detail="All submitted requests" icon={ClipboardList} tone="indigo" />
        <StatCard label="Pending changes" value={changes.pending} detail="Submitted or under review" icon={Clock3} tone="amber" />
      </section>

      <section aria-label="Incident distributions" className="grid gap-5 xl:grid-cols-2">
        <ChartCard
          title="Incidents by severity"
          description="Distribution across critical, high, medium and low severity."
          empty={sumDistribution(incidents.bySeverity) === 0}
          emptyMessage="New incidents will appear here once they are reported."
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={incidents.bySeverity} dataKey="count" nameKey="severity" innerRadius={58} outerRadius={92} paddingAngle={3}>
                {incidents.bySeverity.map((entry) => (
                  <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] || "#64748b"} />
                ))}
              </Pie>
              <Tooltip formatter={(value, name) => [value, name]} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Incidents by status"
          description="Current count at each lifecycle stage."
          empty={sumDistribution(incidents.byStatus) === 0}
          emptyMessage="Status counts will appear when incidents enter the workflow."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={incidents.byStatus} margin={{ top: 8, right: 12, bottom: 20, left: -12 }}>
              <CartesianGrid stroke="#e8edf4" vertical={false} />
              <XAxis dataKey="status" angle={-18} textAnchor="end" interval={0} tick={{ fontSize: 11, fill: "#64748b" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
              <Tooltip />
              <Bar dataKey="count" name="Incidents" radius={[5, 5, 0, 0]}>
                {incidents.byStatus.map((entry, index) => (
                  <Cell key={entry.status} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>

      <ChartCard
        title="Change requests by status"
        description="Review pipeline across all submitted change requests."
        empty={sumDistribution(changes.byStatus) === 0}
        emptyMessage="Submitted change requests will appear here."
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={changes.byStatus} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 20 }}>
            <CartesianGrid stroke="#e8edf4" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
            <YAxis type="category" dataKey="status" width={100} tick={{ fontSize: 12, fill: "#64748b" }} />
            <Tooltip />
            <Bar dataKey="count" name="Requests" radius={[0, 5, 5, 0]}>
              {changes.byStatus.map((entry, index) => (
                <Cell key={entry.status} fill={CHANGE_COLORS[index % CHANGE_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
