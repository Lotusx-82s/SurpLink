import React, { createContext, useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Helper to determine dashboard path based on role
  const getRoleDashboard = (role) => {
    switch (role?.toUpperCase()) {
      case "DONOR":
        return "/donor/dashboard";
      case "RECIPIENT":
        return "/recipient/dashboard";
      case "VOLUNTEER":
        return "/volunteer/dashboard";
      case "ADMIN":
        return "/admin/dashboard";
      default:
        return "/";
    }
  };

  // Setup Axios interceptors
  useEffect(() => {
    const requestInterceptor = axios.interceptors.request.use(
      (config) => {
        const stored = localStorage.getItem("foodlink_token");
        if (stored) {
          try {
            const { token: jwt } = JSON.parse(stored);
            if (jwt) {
              config.headers.Authorization = `Bearer ${jwt}`;
            }
          } catch (e) {
            // Malformed storage
          }
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Automatic unauthorized (401) handling
    const responseInterceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          // Token expired or invalid
          localStorage.removeItem("foodlink_token");
          setUser(null);
          setToken(null);
          // Only redirect if not already on login or register
          const currentPath = window.location.pathname;
          if (currentPath !== "/login" && currentPath !== "/register") {
            navigate("/login?sessionExpired=true");
          }
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.request.eject(requestInterceptor);
      axios.interceptors.response.eject(responseInterceptor);
    };
  }, [navigate]);

  // Load and verify session on initial mount
  useEffect(() => {
    const initializeAuth = async () => {
      const stored = localStorage.getItem("foodlink_token");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.token) {
            setToken(parsed.token);
            // Verify with /api/auth/me to get fresh server-authorized user data
            const res = await axios.get("/api/auth/me", {
              headers: { Authorization: `Bearer ${parsed.token}` },
            });
            setUser(res.data.user);
          }
        } catch (err) {
          // Token expired or server rejected
          localStorage.removeItem("foodlink_token");
          setUser(null);
          setToken(null);
        }
      }
      setLoading(false);
    };

    initializeAuth();
  }, []);

  const login = async (email, password) => {
    const res = await axios.post("/api/auth/login", { email, password });
    const { token: jwt, user: loggedUser } = res.data;

    setToken(jwt);
    setUser(loggedUser);
    localStorage.setItem("foodlink_token", JSON.stringify({ token: jwt, user: loggedUser }));

    // Redirect to role-specific dashboard
    const targetDashboard = getRoleDashboard(loggedUser.role);
    navigate(targetDashboard);
    return loggedUser;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("foodlink_token");
    navigate("/");
  };

  const register = async (payload) => {
    const res = await axios.post("/api/auth/register", payload);
    const { token: jwt, user: newUser } = res.data;

    if (jwt && newUser) {
      setToken(jwt);
      setUser(newUser);
      localStorage.setItem("foodlink_token", JSON.stringify({ token: jwt, user: newUser }));
      // Automatically redirect newly registered user to their role dashboard
      const targetDashboard = getRoleDashboard(newUser.role);
      navigate(targetDashboard);
    } else {
      navigate("/login?registered=true");
    }

    return res.data;
  };

  const refreshUser = async () => {
    try {
      const res = await axios.get("/api/auth/me");
      if (res.data && res.data.user) {
        setUser(res.data.user);
        const stored = localStorage.getItem("foodlink_token");
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            localStorage.setItem("foodlink_token", JSON.stringify({ ...parsed, user: res.data.user }));
          } catch (e) {
            // Ignore parse errors
          }
        }
        return res.data.user;
      }
    } catch (err) {
      console.error("Failed to refresh user:", err);
    }
    return null;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        register,
        refreshUser,
        getRoleDashboard,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
