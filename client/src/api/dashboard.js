import { apiClient } from "./client.js";

export async function fetchDashboardSummary() {
  const response = await apiClient.get("/dashboard/summary");
  return response.data.data;
}
