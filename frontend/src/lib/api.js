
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

  // AI summary requests can take longer than normal API requests.
  const isSummaryRequest = path.includes("/summarize");

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    isSummaryRequest ? 120000 : 30000
  );

  // Preserve a caller-provided abort signal.
  const originalSignal = options.signal;

  const abortRequest = () => controller.abort();

  if (originalSignal) {
    if (originalSignal.aborted) {
      controller.abort();
    } else {
      originalSignal.addEventListener("abort", abortRequest, {
        once: true
      });
    }
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
      signal: controller.signal
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        isSummaryRequest
          ? "AI summary is taking too long. Please try again."
          : "Request timed out. Please try again."
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);

    originalSignal?.removeEventListener(
      "abort",
      abortRequest
    );
  }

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
    throw new Error(
      data?.message || `Request failed (${response.status})`
    );
  }

  return data;
}
