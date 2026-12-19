import { Capacitor } from '@capacitor/core';

const STORAGE_SERVER_KEY = 'svr_server_url';
const STORAGE_TOKEN_KEY = 'svr_auth_token';

export function getConfiguredServerUrl(): string {
  const saved = localStorage.getItem(STORAGE_SERVER_KEY);
  if (saved && saved.trim()) {
    return saved.trim().replace(/\/+$/, '');
  }
  const envApiUrl = (import.meta as any).env?.VITE_API_URL;
  if (envApiUrl && String(envApiUrl).trim()) {
    return String(envApiUrl).trim().replace(/\/+$/, '');
  }
  if (Capacitor.isNativePlatform()) {
    // Default Android emulator host alias; set VITE_API_URL or update via Server Settings for deployed HTTPS URL
    return 'http://10.0.2.2:4000';
  }
  return '';
}

export function setConfiguredServerUrl(url: string) {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned) {
    localStorage.removeItem(STORAGE_SERVER_KEY);
  } else {
    localStorage.setItem(STORAGE_SERVER_KEY, cleaned);
  }
}

export function getToken(): string | null {
  return localStorage.getItem(STORAGE_TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(STORAGE_TOKEN_KEY, token);
  else localStorage.removeItem(STORAGE_TOKEN_KEY);
}

export function resolveApiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const base = getConfiguredServerUrl();
  return `${base}${path}`;
}

export function resolveAssetUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const base = getConfiguredServerUrl();
  return `${base}${path}`;
}

export function getWsUrl(token: string | null): string {
  const base = getConfiguredServerUrl();
  let wsBase = '';
  if (base) {
    wsBase = base.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
  } else {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsBase = `${proto}//${window.location.host}`;
  }
  const q = token ? `?token=${encodeURIComponent(token)}` : '';
  return `${wsBase}/ws${q}`;
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function uploadRequestImages(files: File[]): Promise<string[]> {
  if (!files.length) return [];
  const form = new FormData();
  for (const file of files) {
    form.append('images', file);
  }
  const data = await apiFetch<{ urls: string[] }>('/api/requests/upload', {
    method: 'POST',
    body: form,
  });
  return data.urls;
}
