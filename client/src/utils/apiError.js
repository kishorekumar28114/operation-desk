export function getApiErrorMessage(error, fallback) {
  if (error.response?.data?.error?.message) {
    return error.response.data.error.message;
  }
  if (error.request && !error.response) {
    return "Could not reach the OpsDesk API. Check the connection and try again.";
  }
  return fallback;
}
