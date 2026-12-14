import axios from "axios";

const TOKEN_KEY = "opsdesk.accessToken";
const AUTH_INVALID_EVENT = "opsdesk:auth-invalid";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use((config) => {
  const token = window.sessionStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const config = error.config;
    const isAuthSubmission = /\/auth\/(login|register)$/.test(config?.url || "");
    if (error.response?.status === 401 && config?.headers?.Authorization && !isAuthSubmission) {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(AUTH_INVALID_EVENT));
    }
    return Promise.reject(error);
  },
);

export { AUTH_INVALID_EVENT, TOKEN_KEY };
