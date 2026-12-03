import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi } from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("stockpilot_token")));

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem("stockpilot_token");
    if (!token) return;
    try {
      const data = await authApi.me();
      setUser(data.user);
    } catch {
      localStorage.removeItem("stockpilot_token");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("stockpilot_token");
    if (!token) return undefined;
    authApi
      .me()
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem("stockpilot_token");
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function login(email, password) {
    const data = await authApi.login({ email, password });
    localStorage.setItem("stockpilot_token", data.token);
    setUser(data.user);
    return data.user;
  }

  async function register(payload) {
    const data = await authApi.register(payload);
    localStorage.setItem("stockpilot_token", data.token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    localStorage.removeItem("stockpilot_token");
    setUser(null);
  }

  async function updateProfile(payload) {
    const data = await authApi.updateProfile(payload);
    setUser(data.user);
    return data.user;
  }

  const isAdmin = user?.role === "admin";
  const isStaff = user?.role === "staff";
  const isPrivileged = isAdmin || isStaff;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin,
        isStaff,
        isPrivileged,
        login,
        register,
        logout,
        updateProfile,
        refreshSession: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
