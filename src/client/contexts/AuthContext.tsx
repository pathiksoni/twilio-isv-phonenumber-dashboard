import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface AccountInfo {
  accountSid: string;
  friendlyName: string;
  status: string;
  type: string;
}

interface AuthContextType {
  token: string | null;
  account: AccountInfo | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (accountSid: string, authToken: string, storageMode?: 'session' | 'encrypted') => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    const savedToken = localStorage.getItem('authToken');
    const savedAccount = localStorage.getItem('accountInfo');

    if (savedToken && savedAccount) {
      setToken(savedToken);
      setAccount(JSON.parse(savedAccount));

      // Verify token is still valid
      verifyToken(savedToken).catch(() => {
        // Token invalid, clear everything
        localStorage.removeItem('authToken');
        localStorage.removeItem('accountInfo');
        setToken(null);
        setAccount(null);
      });
    }

    setIsLoading(false);
  }, []);

  const verifyToken = async (authToken: string): Promise<void> => {
    const response = await fetch('/api/auth/verify', {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!response.ok) {
      throw new Error('Token invalid');
    }
  };

  const login = async (accountSid: string, authToken: string, storageMode: 'session' | 'encrypted' = 'session'): Promise<void> => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountSid, authToken, storageMode }),
    });

    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || result.message || 'Login failed');
    }

    const result = await response.json();
    const sessionToken = result.data.token;
    const accountInfo = result.data.account;

    // Save to state and localStorage
    setToken(sessionToken);
    setAccount(accountInfo);
    localStorage.setItem('authToken', sessionToken);
    localStorage.setItem('accountInfo', JSON.stringify(accountInfo));
  };

  const logout = () => {
    // Call logout endpoint if token exists
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {
        // Ignore errors on logout
      });
    }

    // Clear local state
    setToken(null);
    setAccount(null);
    localStorage.removeItem('authToken');
    localStorage.removeItem('accountInfo');
  };

  const value: AuthContextType = {
    token,
    account,
    isAuthenticated: !!token,
    isLoading,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
