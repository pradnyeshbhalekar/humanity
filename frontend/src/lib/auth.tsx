import type { Href } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { api, setAuthToken, setUnauthorizedHandler, type Role, type User } from './api';
import { BHS_QUESTIONS, type Answers } from './bhs';
import { storage } from './storage';

const TOKEN_KEY = 'humanity.token';
// Answers from an assessment taken before logging in. Saved to the account right after login.
const PENDING_KEY = 'humanity.pendingAnswers';
// Web only: where to go after Google sends the browser back to /auth.
const NEXT_KEY = 'humanity.authNext';

type AuthState = {
  user: User | null;
  ready: boolean;
  /** Sign in or sign up with Google. On web the page navigates away (resolves to null); on phones it
   *  resolves to the signed-in user, or null if they closed the browser. */
  signInWithGoogle: (role: Role, next?: string) => Promise<User | null>;
  /** Finish sign-in with the ticket from the redirect URL (the /auth route on web). */
  finishSignIn: (ticket: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export async function savePendingAnswers(answers: Answers) {
  await storage.set(PENDING_KEY, JSON.stringify(answers));
}

/** A visitor's saved answers (a check-in taken before signing in), if there are valid ones. */
export async function loadPendingAnswers(): Promise<Answers | null> {
  const raw = await storage.get(PENDING_KEY);
  if (!raw) return null;
  try {
    const answers: unknown = JSON.parse(raw);
    const valid =
      Array.isArray(answers) &&
      answers.length === BHS_QUESTIONS.length &&
      answers.every((a) => typeof a === 'boolean');
    return valid ? answers : null;
  } catch {
    return null;
  }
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

/** Reads `ticket` / `error` from the fragment the API appends to the redirect URL. */
export function parseAuthRedirect(url: string): { ticket?: string; error?: string } {
  const hash = url.split('#')[1] ?? '';
  const params = new URLSearchParams(hash);
  return { ticket: params.get('ticket') ?? undefined, error: params.get('error') ?? undefined };
}

/** Where Google sign-in returns to: this app's /auth route. */
function authRedirectUrl() {
  if (Platform.OS === 'web') return `${window.location.origin}/auth`;
  // positivecampus://auth in a build, exp://<host>/--/auth in Expo Go.
  return Linking.createURL('auth');
}

export async function consumeAuthNext() {
  const next = await storage.get(NEXT_KEY);
  if (next) await storage.remove(NEXT_KEY);
  return next ?? undefined;
}

// The same ticket can reach us twice on Android (auth session result and deep link): sign in once.
const inFlight = new Map<string, Promise<User>>();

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

  const finishSignIn = useCallback(
    (ticket: string) => {
      let pending = inFlight.get(ticket);
      if (!pending) {
        pending = api.exchangeTicket(ticket).then((res) => start(res.token, res.user));
        inFlight.set(ticket, pending);
        pending.catch(() => inFlight.delete(ticket));
      }
      return pending;
    },
    [start],
  );

  const signInWithGoogle = useCallback(
    async (role: Role, next?: string) => {
      const url = api.googleStartUrl(role, authRedirectUrl());
      if (Platform.OS === 'web') {
        if (next) await storage.set(NEXT_KEY, next);
        else await storage.remove(NEXT_KEY);
        window.location.assign(url);
        return null;
      }
      const result = await WebBrowser.openAuthSessionAsync(url, authRedirectUrl());
      if (result.type !== 'success') return null;
      const { ticket, error } = parseAuthRedirect(result.url);
      if (error) throw new Error(error);
      if (!ticket) throw new Error('Google sign-in did not finish. Please try again.');
      return finishSignIn(ticket);
    },
    [finishSignIn],
  );

  const value = useMemo<AuthState>(
    () => ({ user, ready, signInWithGoogle, finishSignIn, logout: clear, setUser }),
    [user, ready, signInWithGoogle, finishSignIn, clear],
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
  if (!user.profile_complete) return '/onboarding' as const;
  return user.role === 'counselor' ? ('/counselor' as const) : ('/student' as const);
}

/** After sign-in: onboarding first if needed (keeping `next`), then the page they were heading to
 *  if it belongs to their role, else their home. */
export function destinationAfterSignIn(user: User, next?: string): Href {
  if (!user.profile_complete) return { pathname: '/onboarding', params: next ? { next } : {} };
  return (next && next.startsWith(`/${user.role}`) ? next : homeFor(user)) as Href;
}
