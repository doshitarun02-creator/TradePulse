import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import client, { clearAccessToken, setAccessToken } from "../api/client";

const AuthContext = createContext(null);

const normalizeUser = (payload) => {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  return {
    id: payload.id ?? payload._id ?? null,
    name: payload.name ?? "",
    email: payload.email ?? "",
    role: payload.role ?? "user",
    walletBalance: payload.wallet_balance ?? payload.walletBalance ?? 0,
  };
};

const extractAuthPayload = (responseData) => {
  const data = responseData?.data ?? responseData ?? {};
  const token =
    data.token ??
    data.access_token ??
    data.accessToken ??
    data.jwt ??
    null;

  const user =
    normalizeUser(data.user) ??
    normalizeUser(data.profile) ??
    normalizeUser(data.account);

  return { token, user };
};

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(null);
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(false);

  const applySession = useCallback((nextToken, nextUser) => {
    const normalizedUser = normalizeUser(nextUser);

    setTokenState(nextToken);
    setUser(normalizedUser);
    setAccessToken(nextToken);
  }, []);

  const clearSession = useCallback(() => {
    setTokenState(null);
    setUser(null);
    clearAccessToken();
  }, []);

  const login = useCallback(
    async (credentials) => {
      const response = await client.post("/login", credentials);
      const { token: nextToken, user: nextUser } = extractAuthPayload(response.data);

      if (!nextToken || !nextUser) {
        throw new Error("Invalid login response");
      }

      applySession(nextToken, nextUser);
      return { token: nextToken, user: nextUser };
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const response = await client.post("/register", payload);
      const { token: nextToken, user: nextUser } = extractAuthPayload(response.data);

      if (nextToken && nextUser) {
        applySession(nextToken, nextUser);
        return { token: nextToken, user: nextUser };
      }

      return response.data;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      if (token) {
        await client.post("/logout");
      }
    } catch {
      return clearSession();
    }

    clearSession();
  }, [clearSession, token]);

  useEffect(() => {
    setAccessToken(token);
    return () => clearAccessToken();
  }, [token]);

  const value = useMemo(
    () => ({
      token,
      user,
      isBootstrapping,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === "admin",
      login,
      register,
      logout,
      setSession: applySession,
      clearSession,
      setUser,
    }),
    [token, user, isBootstrapping, login, register, logout, applySession, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
}
