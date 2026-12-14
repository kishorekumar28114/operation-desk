import { apiClient } from "./client.js";

export async function fetchChanges(params = {}) {
  const response = await apiClient.get("/changes", { params });
  return response.data.data;
}

export async function createChange(details) {
  const response = await apiClient.post("/changes", details);
  return response.data.data.change;
}

export async function fetchChange(id) {
  const response = await apiClient.get(`/changes/${encodeURIComponent(id)}`);
  return response.data.data.change;
}

export async function fetchChangeHistory(id) {
  const response = await apiClient.get(`/changes/${encodeURIComponent(id)}/history`);
  return response.data.data.history;
}

export async function reviewChange(id, details) {
  const response = await apiClient.patch(`/changes/${encodeURIComponent(id)}/review`, details);
  return response.data.data.change;
}
