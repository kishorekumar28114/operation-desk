import { apiClient } from "./client.js";

export async function fetchIncidents(params = {}) {
  const response = await apiClient.get("/incidents", { params });
  return response.data.data;
}

export async function createIncident(details) {
  const response = await apiClient.post("/incidents", details);
  return response.data.data.incident;
}

export async function fetchIncident(id) {
  const response = await apiClient.get(`/incidents/${encodeURIComponent(id)}`);
  return response.data.data.incident;
}

export async function updateIncident(id, updates) {
  const response = await apiClient.patch(`/incidents/${encodeURIComponent(id)}`, updates);
  return response.data.data.incident;
}

export async function assignIncident(id, assigneeId) {
  const response = await apiClient.patch(`/incidents/${encodeURIComponent(id)}/assign`, { assigneeId });
  return response.data.data.incident;
}

export async function updateIncidentStatus(id, details) {
  const response = await apiClient.patch(`/incidents/${encodeURIComponent(id)}/status`, details);
  return response.data.data.incident;
}

export async function fetchIncidentComments(id) {
  const response = await apiClient.get(`/incidents/${encodeURIComponent(id)}/comments`);
  return response.data.data.comments;
}

export async function createIncidentComment(id, body) {
  const response = await apiClient.post(`/incidents/${encodeURIComponent(id)}/comments`, { body });
  return response.data.data.comment;
}

export async function fetchUsers(params = {}) {
  const response = await apiClient.get("/users", { params });
  return response.data.data;
}
