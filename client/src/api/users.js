import { apiClient } from "./client.js";

export async function fetchUsers(params = {}) {
  const response = await apiClient.get("/users", { params });
  return response.data.data;
}

export async function fetchUser(id) {
  const response = await apiClient.get(`/users/${encodeURIComponent(id)}`);
  return response.data.data.user;
}

export async function updateUserProfile(id, updates) {
  const response = await apiClient.patch(`/users/${encodeURIComponent(id)}`, updates);
  return response.data.data.user;
}

export async function changeUserRole(id, role) {
  const response = await apiClient.patch(`/users/${encodeURIComponent(id)}/role`, { role });
  return response.data.data.user;
}
