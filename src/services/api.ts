import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('erp_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle unauthorized errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('erp_token');
      localStorage.removeItem('erp_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Downloads a protected file (Excel / PDF) using authenticated Axios request.
 */
export async function downloadAuthorizedFile(path: string, filename: string, openInTab = false) {
  const response = await api.get(path, { responseType: 'blob' });
  const contentType =
    typeof response.headers['content-type'] === 'string'
      ? response.headers['content-type']
      : 'application/octet-stream';
  const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: contentType }));

  if (openInTab) {
    window.open(blobUrl, '_blank');
  } else {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
}
