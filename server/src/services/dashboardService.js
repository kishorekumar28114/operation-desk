const Incident = require("../models/Incident");
const ChangeRequest = require("../models/ChangeRequest");

const INCIDENT_STATUSES = ["Open", "Assigned", "In Progress", "Resolved", "Closed"];
const SEVERITIES = ["Critical", "High", "Medium", "Low"];
const CHANGE_STATUSES = ["Submitted", "Under Review", "Approved", "Rejected"];

function distribution(rows, labels, key) {
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  return labels.map((label) => ({ [key]: label, count: counts.get(label) || 0 }));
}

async function getSummary() {
  const [incidentFacets, changeCounts] = await Promise.all([
    Incident.aggregate([
      {
        $facet: {
          totals: [{
            $group: {
              _id: null,
              total: { $sum: 1 },
              open: { $sum: { $cond: [{ $eq: ["$status", "Open"] }, 1, 0] } },
              inProgress: { $sum: { $cond: [{ $eq: ["$status", "In Progress"] }, 1, 0] } },
              resolved: { $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] } },
              critical: { $sum: { $cond: [{ $eq: ["$severity", "Critical"] }, 1, 0] } },
            },
          }],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          bySeverity: [{ $group: { _id: "$severity", count: { $sum: 1 } } }],
        },
      },
    ]),
    ChangeRequest.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const facet = incidentFacets[0] || { totals: [], byStatus: [], bySeverity: [] };
  const totals = facet.totals[0] || {
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    critical: 0,
  };
  const changes = new Map(changeCounts.map((row) => [row._id, row.count]));
  const totalChanges = changeCounts.reduce((sum, row) => sum + row.count, 0);

  return {
    incidents: {
      total: totals.total,
      open: totals.open,
      inProgress: totals.inProgress,
      resolved: totals.resolved,
      critical: totals.critical,
      bySeverity: distribution(facet.bySeverity, SEVERITIES, "severity"),
      byStatus: distribution(facet.byStatus, INCIDENT_STATUSES, "status"),
    },
    changes: {
      total: totalChanges,
      pending: (changes.get("Submitted") || 0) + (changes.get("Under Review") || 0),
      byStatus: CHANGE_STATUSES.map((status) => ({ status, count: changes.get(status) || 0 })),
    },
  };
}

module.exports = { getSummary };
