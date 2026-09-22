import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '../../shared/contracts.js';
import { api, errorMessage } from './api.js';
type Auth = {
  user: User | null;
  setUser: (user: User | null) => void;
  updateUser: (user: User) => void;
  logout: () => Promise<void>;
};
const Context = createContext<Auth | null>(null);
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('AuthProvider is missing');
  return value;
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api<User | null>('/auth/me', { signal: controller.signal })
      .then(setUser)
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    const expired = () => setUser(null);
    window.addEventListener('session-expired', expired);
    return () => {
      controller.abort();
      window.removeEventListener('session-expired', expired);
    };
  }, [attempt]);
  const logout = async () => {
    await api('/auth/logout', { method: 'POST', body: '{}' });
    setUser(null);
  };
  const updateUser = (updated: User) => {
    // A late mutation response must not restore a session that has signed out.
    setUser((current) => (current?.id === updated.id ? updated : current));
  };
  if (loading)
    return (
      <main className="boot" role="status">
        Opening FounderMatch…
      </main>
    );
  if (error)
    return (
      <main className="boot">
        <h1>Could not connect</h1>
        <p role="alert">{error}</p>
        <button onClick={() => setAttempt((v) => v + 1)}>Try again</button>
      </main>
    );
  return (
    <Context.Provider value={{ user, setUser, updateUser, logout }}>
      {children}
    </Context.Provider>
  );
}
