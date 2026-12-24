import API_URL from "../config/api";

const clearMainSession = () => {
  localStorage.removeItem("mainToken");
  localStorage.removeItem("userRole");
  localStorage.removeItem("ngo");
  localStorage.removeItem("adopter");
  localStorage.removeItem("adopterId");
};

export const mainFetch = async (url, options = {}) => {
  const token = localStorage.getItem("mainToken");

  // No token: don't send an unauthenticated protected request.
  if (!token) {
    clearMainSession();
    window.location.href = "/";
    return;
  }

  // Support both relative API paths and existing full URLs.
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
    clearMainSession();
    window.location.href = "/";
    return;
  }

  return res;
};