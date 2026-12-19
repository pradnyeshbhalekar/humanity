import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { api, setAuthToken, setUnauthorizedHandler, type RegisterInput, type User } from './api';
import type { Answers } from './bhs';
import { storage } from './storage';

const TOKEN_KEY = 'humanity.token';
// Answers from an assessment taken before logging in. Saved to the account right after login.
const PENDING_KEY = 'humanity.pendingAnswers';

type AuthState = {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export async function savePendingAnswers(answers: Answers) {
  await storage.set(PENDING_KEY, JSON.stringify(answers));
}

async function flushPendingAnswers(user: User) {
  const raw = await storage.get(PENDING_KEY);
  if (!raw) return;
  await storage.remove(PENDING_KEY);
  if (user.role !== 'student') return;
  try {
    await api.submitAssessment(JSON.parse(raw));
  } catch {
    // Non-fatal: the student can retake the assessment.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const clear = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await storage.remove(TOKEN_KEY);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void clear());
    (async () => {
      const token = await storage.get(TOKEN_KEY);
      if (token) {
        setAuthToken(token);
        try {
          const { user } = await api.me();
          setUser(user);
        } catch {
          await clear();
        }
      }
      setReady(true);
    })();
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  const start = useCallback(async (token: string, user: User) => {
    setAuthToken(token);
    await storage.set(TOKEN_KEY, token);
    await flushPendingAnswers(user);
    setUser(user);
    return user;
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login: async (email, password) => {
        const res = await api.login(email, password);
        return start(res.token, res.user);
      },
      register: async (input) => {
        const res = await api.register(input);
        return start(res.token, res.user);
      },
      logout: clear,
      setUser,
    }),
    [user, ready, start, clear],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function homeFor(user: User | null) {
  if (!user) return '/' as const;
  return user.role === 'counselor' ? ('/counselor' as const) : ('/student' as const);
}
