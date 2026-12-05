
import API_URL from "../config/api";

export const adminFetch = async (url, options = {}) => {
  const token = localStorage.getItem("adminToken");

  // Support both relative API paths and existing full URLs
  const apiUrl = url.startsWith("http")
    ? url.replace("http://localhost:5000", API_URL)
    : `${API_URL}${url.startsWith("/") ? "" : "/"}${url}`;

  const defaultHeaders = {
    Authorization: `Bearer ${token}`,
  };

  const mergedOptions = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  const res = await fetch(apiUrl, mergedOptions);

  if (res.status === 401) {
    localStorage.removeItem("adminToken");
    window.location.href = "/admin/login";
    return;
  }

  return res;
};
