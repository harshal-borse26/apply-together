import axios from 'axios';

/**
 * Standardize API base URL:
 * - In the browser, always prefer a same-origin '/api' path.
 * - In local development, Vite dev proxy routes '/api' to 'http://localhost:5000'.
 * - In production, Vercel rewrites '/api/:path*' to the deployed backend.
 * - Protects against localhost targets in production builds.
 */
const resolveBaseUrl = () => {
  const envBase = (import.meta.env.VITE_API_BASE_URL || '').trim();

  // Prevent accidental localhost calls in production builds
  if (import.meta.env.PROD && (envBase.includes('localhost') || envBase.includes('127.0.0.1'))) {
    return '/api';
  }

  if (!envBase) {
    return '/api';
  }

  const clean = envBase.replace(/\/+$/, '');
  return clean.endsWith('/api') ? clean : `${clean}/api`;
};

const api = axios.create({
  baseURL: resolveBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to prevent accidental duplicate /api paths
api.interceptors.request.use((config) => {
  if (typeof config.url === 'string') {
    if (config.url.startsWith('/api/')) {
      config.url = config.url.replace(/^\/api\//, '/');
    } else if (config.url === '/api') {
      config.url = '/';
    }
  }
  return config;
});

export default api;

