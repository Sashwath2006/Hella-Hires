// file: certushire_frontend/src/context/AuthContext.tsx

import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { setAuthToken } from '../api';
import type { User } from '../types'; // We'll add User to types.ts

// --- Types ---
interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

// --- Context ---
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// --- Provider ---
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  // On app load, check localStorage for existing token
  useEffect(() => {
    const storedToken = localStorage.getItem('authToken');
    const storedUser = localStorage.getItem('authUser');
    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
      // Set the token for all future axios requests
      setAuthToken(storedToken);
    }
  }, []);

  const login = (token: string, user: User) => {
    setToken(token);
    setUser(user);
    // Store in localStorage
    localStorage.setItem('authToken', token);
    localStorage.setItem('authUser', JSON.stringify(user));
    // Set for all future requests
    setAuthToken(token);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    // Remove from localStorage
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    // Remove from axios defaults
    setAuthToken(null);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      login, 
      logout, 
      isAuthenticated: !!token 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

// --- Hook ---
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};