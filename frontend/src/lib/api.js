
export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000"
).replace(/\/$/, "");

export async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include"
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (
    response.status === 401 &&
    !path.includes("/auth/login") &&
    !path.includes("/auth/signup")
  ) {
    [
      "pulseworksLoggedIn",
      "pulseworksCurrentUser",
      "pulseworksRole",
      "pulseworksUserId"
    ].forEach((key) => localStorage.removeItem(key));

    window.location.assign("/login");
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    throw new Error(data?.message || `Request failed (${response.status})`);
  }

  return data;
}
