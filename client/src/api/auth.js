import { apiClient } from "./client.js";

export async function registerAccount(details) {
  const response = await apiClient.post("/auth/register", details);
  return response.data.data.user;
}

export async function loginAccount(credentials) {
  const response = await apiClient.post("/auth/login", credentials);
  return response.data.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get("/auth/me");
  return response.data.data.user;
}
