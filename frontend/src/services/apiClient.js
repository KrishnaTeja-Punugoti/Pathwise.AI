import { auth } from '../firebase/firebase';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://127.0.0.1:8002/api/v1' : '');

function requireApiBaseUrl() {
  if (!API_BASE_URL) {
    throw new Error(
      'VITE_API_BASE_URL is not configured for this production build.'
    );
  }
  return API_BASE_URL.replace(/\/+$/, '');
}

/**
 * Make an authenticated REST request to the PathWise FastAPI backend.
 */
export async function apiRequest(path, options = {}) {
  const baseUrl = requireApiBaseUrl();
  const { timeoutMs = 45000, ...fetchOptions } = options;
  const headers = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers || {}),
  };

  if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...fetchOptions,
      headers,
      signal: fetchOptions.signal || controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `API request failed (${response.status})`);
  }
  return data;
}

export { API_BASE_URL };

/**
 * Make an authenticated multipart/form-data request to the PathWise FastAPI backend.
 */
export async function apiFormRequest(path, formData, options = {}) {
  const baseUrl = requireApiBaseUrl();
  const { timeoutMs = 45000, ...fetchOptions } = options;
  const headers = {};
  if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers,
      body: formData,
      signal: fetchOptions.signal || controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `API request failed (${response.status})`);
  }
  return data;
}
