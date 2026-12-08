// frontend/lib/api.js

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("lawgic_token");
}

function getUser() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("lawgic_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isLoggedIn() {
  return !!(getToken() && getUser());
}

function clearSession() {
  localStorage.removeItem("lawgic_token");
  localStorage.removeItem("lawgic_user");
}

function getWsBaseUrl() {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
  return base.replace(/^http/, "ws");
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Request failed");
  return data;
}

export { getToken, getUser, isLoggedIn, clearSession, getWsBaseUrl };

export async function login(email, password) {
  const formData = new URLSearchParams();
  formData.append("username", email);
  formData.append("password", password);

  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formData.toString(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "Login failed");
  return data;
}

export const loginUser = login;

export async function registerUser(formData) {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: formData.name,
      email: formData.email,
      password: formData.password,
      phone_num: formData.phone,
      role: "client",
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || "User registration failed");
  return data;
}

export async function checkLicenceCard(which, number, file) {
  const body = new FormData();
  body.append("which", which);
  body.append("number", number || "");
  body.append("file", file);
  let res;
  try {
    res = await fetch(`${API_BASE_URL}/auth/check-license-card`, { method: "POST", body });
  } catch {
    throw new Error("Could not reach the server to check the document. Please try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((typeof data?.detail === "string" && data.detail) || "The document could not be checked");
  return data;
}

export async function registerLawyer(formData) {
  // multipart: the two licence documents travel with the form
  const body = new FormData();
  body.append("name", formData.fullName);
  body.append("email", formData.email);
  body.append("password", formData.password);
  body.append("phone_num", formData.phone || "");
  body.append("specialization", formData.specialization);
  body.append("jurisdiction", formData.jurisdiction);
  body.append("lhc_license_number", formData.lhcNumber);
  body.append("pbc_license_number", formData.pbcNumber);
  body.append("lhc_license_file", formData.lhcLicenseFile);
  body.append("pbc_license_file", formData.pbcLicenseFile);
  if (formData.bio) body.append("bio_data", formData.bio);
  if (formData.experience !== "") body.append("years_of_experience", String(Number(formData.experience)));
  if (formData.officeAddress) body.append("office_address", formData.officeAddress);
  if (formData.hourlyRate !== "") body.append("consultation_fee", String(Number(formData.hourlyRate)));
  if (formData.city) body.append("city", formData.city);
  if (formData.lawSchool) body.append("law_school", formData.lawSchool);
  if (formData.gradYear !== "") body.append("grad_year", String(Number(formData.gradYear)));
  if (formData.degreeType) body.append("degree_type", formData.degreeType);

  let res;
  try {
    // no Content-Type header: the browser adds the multipart boundary itself
    res = await fetch(`${API_BASE_URL}/auth/register-lawyer`, { method: "POST", body });
  } catch {
    throw new Error("Could not reach the server. Please check your connection and try again.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) {
    const detail = data?.detail;
    const message = Array.isArray(detail) ? detail.map((d) => d.msg).join("; ") : detail;
    throw new Error(message || "Lawyer registration failed");
  }
  return data;
}

// ---- administrator: lawyer licence approvals ----
export function adminListLawyers(status = "") {
  return apiFetch(`/admin/lawyers${status ? `?status_filter=${encodeURIComponent(status)}` : ""}`);
}

export function adminDecideLawyer(lawyerId, action, note = "") {
  return apiFetch(`/admin/lawyers/${lawyerId}/${action}`, {
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

export async function adminOpenLicense(lawyerId, which) {
  const res = await fetch(`${API_BASE_URL}/admin/lawyers/${lawyerId}/documents/${which}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error("Could not load the document");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function getMyProfile() {
  return apiFetch("/users/me");
}

export function updateMyProfile(data) {
  return apiFetch("/users/me", {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function uploadMyAvatar(file) {
  const form = new FormData();
  form.append("file", file);
  // no Content-Type header: the browser adds the multipart boundary itself
  let res;
  try {
    res = await fetch(`${API_BASE_URL}/users/me/avatar`, {
      method: "POST",
      headers: authHeaders(),
      body: form,
    });
  } catch {
    throw new Error("Could not reach the server. Please check that it is running and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (typeof data.detail === "string") throw new Error(data.detail);
    throw new Error(
      res.status >= 500
        ? "The server could not save the photo. Please try again later."
        : "Could not upload the photo."
    );
  }
  return data;
}

export async function removeMyAvatar() {
  const res = await fetch(`${API_BASE_URL}/users/me/avatar`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Could not remove the photo");
  return data;
}

export function getMyStats() {
  return apiFetch("/users/me/stats");
}

export function getMyLawyerProfile() {
  return apiFetch("/lawyers/me");
}

export function updateLawyerProfile(data) {
  return apiFetch("/lawyers/profile", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function searchLawyers(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch(`/lawyers/search${qs ? "?" + qs : ""}`);
}

export function getLawyerById(id) {
  return apiFetch(`/lawyers/${id}`);
}

export function getLawyerReviews(lawyerId) {
  return apiFetch(`/reviews/lawyer/${lawyerId}`);
}

export function getMyCases(statusFilter) {
  const qs = statusFilter ? `?status_filter=${statusFilter}` : "";
  return apiFetch(`/cases/my${qs}`);
}

export function getCaseById(caseId) {
  return apiFetch(`/cases/${caseId}`);
}

export function createCase(caseData) {
  return apiFetch("/cases/", { method: "POST", body: JSON.stringify(caseData) });
}

export function inviteLawyerToCase(caseId, lawyerId) {
  return apiFetch(`/cases/${caseId}/invite`, {
    method: "POST",
    body: JSON.stringify([lawyerId]),
  });
}

export function updateCaseStatus(caseId, status) {
  return apiFetch(`/cases/${caseId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function getMyRequests(statusFilter) {
  const qs = statusFilter ? `?status_filter=${statusFilter}` : "";
  return apiFetch(`/cases/requests/my${qs}`);
}

export function getClientRequests() {
  return apiFetch("/cases/client-requests/my");
}

export function respondToRequest(requestId, status) {
  return apiFetch(`/cases/requests/${requestId}/respond`, {
    method: "POST",
    body: JSON.stringify({ status }),
  });
}

export function getMyAppointments(filters = {}) {
  const qs = new URLSearchParams(
    Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== ""))
  ).toString();
  return apiFetch(`/appointments/my${qs ? "?" + qs : ""}`);
}

export function createAppointment(lawyerId, modeOfComm, scheduledAt, notes) {
  return apiFetch("/appointments/", {
    method: "POST",
    body: JSON.stringify({
      lawyer_id: lawyerId,
      mode_of_comm: modeOfComm,
      scheduled_at: scheduledAt,
      notes: notes || null,
    }),
  });
}

export function updateAppointmentStatus(apptId, status) {
  return apiFetch(`/appointments/${apptId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function getMyConversations(skip = 0, limit = 20) {
  return apiFetch(`/conversations/?skip=${skip}&limit=${limit}`);
}

export function getOrCreateConversation(otherUserId, title, initialMessage) {
  return apiFetch("/conversations/", {
    method: "POST",
    body: JSON.stringify({
      other_user_id: otherUserId,
      title: title || null,
      initial_message: initialMessage || null,
    }),
  });
}

export function getConversationMessages(convId, skip = 0, limit = 50) {
  return apiFetch(`/conversations/${convId}/messages?skip=${skip}&limit=${limit}`);
}

export function sendConversationMessage(convId, content) {
  return apiFetch(`/conversations/${convId}/messages`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function markConversationRead(convId) {
  return apiFetch(`/conversations/${convId}/read`, { method: "PATCH" });
}

export function getAISessions() {
  return apiFetch("/ai/sessions");
}
