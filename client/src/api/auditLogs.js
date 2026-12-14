import { apiClient } from "./client.js";

export async function fetchAuditLogs(params = {}) {
  const response = await apiClient.get("/audit-logs", { params });
  return response.data.data;
}
