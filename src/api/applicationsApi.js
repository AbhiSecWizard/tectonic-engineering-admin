// Talks to /api/applications on the server (admin side).
// Uses the same VITE_API_URL and login cookie as openingsApi.js.
// If you have an axios instance, replace the body of `request` with it.

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const BASE = `${API_URL}/api/applications`;

// Same list as the server model
export const APPLICATION_STATUSES = ["new", "shortlisted", "interview", "rejected", "hired"];

// Badge colours for each status
export const STATUS_STYLES = {
  new: "border-blue-200 bg-blue-50 text-blue-700",
  shortlisted: "border-indigo-200 bg-indigo-50 text-indigo-700",
  interview: "border-amber-200 bg-amber-50 text-amber-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
  hired: "border-green-200 bg-green-50 text-green-700",
};

const request = async (path = "", { method = "GET", body, params } = {}) => {
  const query = params
    ? new URLSearchParams(
        Object.entries(params).filter(([, value]) => value !== "" && value != null)
      ).toString()
    : "";

  const response = await fetch(`${BASE}${path}${query ? `?${query}` : ""}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await response.json().catch(() => ({}));

  if (!response.ok || json.success === false) {
    const error = new Error(json.message || "Something went wrong. Please try again.");
    error.errors = json.errors || [];
    throw error;
  }

  return json;
};

// The CV is a private file, so it is fetched with the login and then shown from memory.
// View opens it in a new tab. Download saves it as "<name> - CV.pdf".
const openCv = async (application, { download = false } = {}) => {
  // Open the tab first, because browsers block a tab opened after waiting for the server
  const tab = download ? null : window.open("", "_blank");

  try {
    const response = await fetch(
      `${BASE}/admin/${application._id}/cv${download ? "" : "?inline=true"}`,
      { credentials: "include" }
    );

    if (!response.ok) {
      const json = await response.json().catch(() => ({}));
      throw new Error(json.message || "Could not open the CV");
    }

    const url = URL.createObjectURL(await response.blob());

    if (download) {
      const link = document.createElement("a");
      link.href = url;
      link.download = `${application.name} - CV.pdf`;
      link.click();
    } else if (tab) {
      tab.location.href = url;
    } else {
      window.open(url, "_blank"); // the tab was blocked, try once more
    }

    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    if (tab) tab.close();
    throw error;
  }
};

export const applicationsApi = {
  stats: () => request("/admin/stats"),
  list: (params) => request("/admin/all", { params }),
  get: (id) => request(`/admin/${id}`),
  setStatus: (id, status) =>
    request(`/admin/${id}/status`, { method: "PATCH", body: { status } }),
  addNote: (id, text) => request(`/admin/${id}/notes`, { method: "POST", body: { text } }),
  remove: (id) => request(`/admin/${id}`, { method: "DELETE" }),
  openCv,
};