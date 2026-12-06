// Talks to /api/openings on the server.
// If your project already has an axios instance (the one AuthContext uses),
// replace the body of `request` with it. Nothing else needs to change.

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const BASE = `${API_URL}/api/openings`;

// Same lists as the server model
export const DEPARTMENTS = ["Structure Design", "Steel Detailing", "Administration", "Other"];
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Internship", "Contract"];
export const STATUSES = ["draft", "open", "closed"];

const request = async (path = "", { method = "GET", body, params } = {}) => {
  const query = params
    ? new URLSearchParams(
        Object.entries(params).filter(([, value]) => value !== "" && value != null)
      ).toString()
    : "";

  const response = await fetch(`${BASE}${path}${query ? `?${query}` : ""}`, {
    method,
    credentials: "include", // sends the login cookie, if you use cookie auth
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await response.json().catch(() => ({}));

  if (!response.ok || json.success === false) {
    const error = new Error(json.message || "Something went wrong. Please try again.");
    error.errors = json.errors || []; // list of form messages from the server
    throw error;
  }

  return json;
};

export const openingsApi = {
  list: (params) => request("/admin/all", { params }),
  get: (id) => request(`/admin/${id}`),
  create: (body) => request("", { method: "POST", body }),
  update: (id, body) => request(`/${id}`, { method: "PUT", body }),
  setStatus: (id, status) => request(`/${id}/status`, { method: "PATCH", body: { status }}),
  remove: (id) => request(`/${id}`, { method: "DELETE" }),
}



