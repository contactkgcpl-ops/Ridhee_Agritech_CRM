import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  company: {
    id: string;
    name: string;
    code: string;
    currency: string;
    taxNumber?: string;
    website?: string | null;
    logoUrl?: string | null;
  };
  branch?: {
    id: string;
    name: string;
  } | null;
  roles: string[];
  permissions: string[];
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  hasPermission: (module: string, action: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('erp_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('erp_token'));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function verifyAuth() {
      const storedToken = localStorage.getItem('erp_token');
      if (storedToken) {
        try {
          const res = await api.get('/auth/me');
          if (res.data.success) {
            setUser(res.data.data);
            localStorage.setItem('erp_user', JSON.stringify(res.data.data));
          }
        } catch (err: any) {
          const status = err?.response?.status;
          // Only clear session if the backend explicitly rejected the token (401/403),
          // not on transient network/5xx errors during dev server restarts.
          if (status === 401 || status === 403) {
            localStorage.removeItem('erp_token');
            localStorage.removeItem('erp_user');
            setUser(null);
            setToken(null);
          }
        }
      }
      setIsLoading(false);
    }

    verifyAuth();
  }, []);

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem('erp_token', newToken);
    localStorage.setItem('erp_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // ignore
    }
    localStorage.removeItem('erp_token');
    localStorage.removeItem('erp_user');
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  };

  const hasPermission = (module: string, action: string): boolean => {
    if (!user) return false;
    if (user.roles.includes('SUPER_ADMIN') || user.permissions.includes('*')) return true;

    const key = `${module.toUpperCase()}:${action.toUpperCase()}`;
    const wildcard = `${module.toUpperCase()}:*`;
    return user.permissions.includes(key) || user.permissions.includes(wildcard);
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

