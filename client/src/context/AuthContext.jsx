import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { fetchCurrentUser, loginAccount } from "../api/auth.js";
import { AUTH_INVALID_EVENT, TOKEN_KEY } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearSession = useCallback(() => {
    window.sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const restoreSession = useCallback(async () => {
    const token = window.sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setSessionError("");
      setSessionExpired(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setSessionError("");
    setSessionExpired(false);
    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
    } catch (error) {
      if (error.response?.status !== 401) {
        setSessionError(
          "We could not restore your session. Check your connection and try again.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleInvalidSession = () => {
      setUser(null);
      setSessionExpired(true);
      setSessionError("Your session has expired. Please sign in again.");
    };
    window.addEventListener(AUTH_INVALID_EVENT, handleInvalidSession);
    void restoreSession();
    return () => window.removeEventListener(AUTH_INVALID_EVENT, handleInvalidSession);
  }, [restoreSession]);

  const signIn = useCallback(async (credentials) => {
    const result = await loginAccount(credentials);
    window.sessionStorage.setItem(TOKEN_KEY, result.token);
    setSessionError("");
    setSessionExpired(false);
    setUser(result.user);
    return result.user;
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSessionError("");
    setSessionExpired(false);
  }, [clearSession]);

  const updateSessionUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const value = useMemo(() => ({
    user,
    isLoading,
    sessionError,
    sessionExpired,
    signIn,
    signOut,
    retrySessionRestore: restoreSession,
    updateSessionUser,
  }), [user, isLoading, sessionError, sessionExpired, signIn, signOut, restoreSession, updateSessionUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
