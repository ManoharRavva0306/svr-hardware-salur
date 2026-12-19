import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import type { Lang, User } from '../types';
import {
  apiFetch,
  getConfiguredServerUrl,
  getToken,
  getWsUrl,
  setConfiguredServerUrl,
  setToken,
} from '../api/client';

interface SyncEventPayload {
  type: string;
  resource?: string;
  action?: string;
  targetId?: string | null;
  timestamp?: string;
}

interface AppContextValue {
  user: User | null;
  loadingAuth: boolean;
  lang: Lang;
  setLang: (lang: Lang) => void;
  serverUrl: string;
  updateServerUrl: (url: string) => void;
  syncConnected: boolean;
  syncTick: number;
  lastSyncResource: string | null;
  login: (userCode: string, password: string) => Promise<User>;
  completeOtpLogin: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  triggerLocalRefresh: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('svr_lang');
    return saved === 'te' ? 'te' : 'en';
  });
  const [serverUrl, setServerUrl] = useState<string>(() => getConfiguredServerUrl());
  const [syncConnected, setSyncConnected] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const [lastSyncResource, setLastSyncResource] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoadingAuth(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(data.user);
      if (data.user.preferredLang) {
        setLangState(data.user.preferredLang);
        localStorage.setItem('svr_lang', data.user.preferredLang);
      }
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser, serverUrl]);

  // Real-time WebSocket connection for instant Website <-> Mobile sync
  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer: number | undefined;

    function connect() {
      try {
        const ws = new WebSocket(getWsUrl(getToken()));
        wsRef.current = ws;

        ws.onopen = () => setSyncConnected(true);
        ws.onclose = () => {
          setSyncConnected(false);
          if (!closedByCleanup) {
            reconnectTimer = window.setTimeout(connect, 3000);
          }
        };
        ws.onerror = () => setSyncConnected(false);
        ws.onmessage = (ev) => {
          try {
            const payload: SyncEventPayload = JSON.parse(ev.data);
            if (payload.type === 'SYNC_EVENT') {
              setLastSyncResource(payload.resource || null);
              setSyncTick((n) => n + 1);
            }
          } catch {
            // ignore
          }
        };
      } catch {
        setSyncConnected(false);
      }
    }

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [user?.id, serverUrl]);

  const setLang = useCallback(
    (nextLang: Lang) => {
      setLangState(nextLang);
      localStorage.setItem('svr_lang', nextLang);
      if (getToken()) {
        apiFetch('/api/auth/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLang: nextLang }),
        }).catch(() => {});
      }
    },
    []
  );

  const login = useCallback(async (userCode: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ userCode, password }),
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const completeOtpLogin = useCallback((token: string, nextUser: User) => {
    setToken(token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const updateServerUrl = useCallback((url: string) => {
    setConfiguredServerUrl(url);
    setServerUrl(getConfiguredServerUrl());
  }, []);

  const triggerLocalRefresh = useCallback(() => {
    setSyncTick((n) => n + 1);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingAuth,
        lang,
        setLang,
        serverUrl,
        updateServerUrl,
        syncConnected,
        syncTick,
        lastSyncResource,
        login,
        completeOtpLogin,
        logout,
        refreshUser,
        triggerLocalRefresh,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
