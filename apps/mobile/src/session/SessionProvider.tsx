import type { Profile } from '@oevpets/core';
import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { themeSync } from '@/theme/storage';

import { account, client } from './client';

/**
 * `unknown`: signed in, but the profile has never been loaded on this phone and cannot be now.
 * After that it is kept, so that the app also opens without a connection.
 */
export type SessionState =
  | { status: 'loading' | 'signed-out' | 'needs-profile' | 'unknown' }
  | { status: 'ready'; profile: Profile };

export type Session = SessionState & {
  email: string | null;
  /** Loads the profile again. False when there was no answer; then nothing changes. */
  reload: () => Promise<boolean>;
};

const SessionContext = createContext<Session | null>(null);

const profileKey = (userId: string) => `profile.${userId}`;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [email, setEmail] = useState<string | null>(null);
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    // Also reports the saved session at the start. Nothing here may wait for another auth call.
    const { data } = client.auth.onAuthStateChange((_, session) => {
      setUserId(session?.user.id ?? null);
      setEmail(session?.user.email ?? null);
      themeSync.setUser(session?.user.id ?? null);
    });
    const refresh = (active: boolean) =>
      void (active ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh());
    refresh(AppState.currentState === 'active');
    const appState = AppState.addEventListener('change', (next) => refresh(next === 'active'));
    return () => {
      data.subscription.unsubscribe();
      appState.remove();
    };
  }, []);

  // Only the newest load counts: an older answer could undo what was just saved, or be about somebody who left.
  const newest = useRef(0);
  const load = useCallback(async (id: string): Promise<boolean> => {
    const mine = ++newest.current;
    const profile = await account.profile(id).catch(() => undefined);
    if (mine !== newest.current) return true;
    if (profile) Storage.setItemSync(profileKey(id), JSON.stringify(profile));
    setState((now) => {
      if (profile) return { status: 'ready', profile };
      if (profile === null) return { status: 'needs-profile' };
      return now.status === 'loading' ? { status: 'unknown' } : now; // No answer: what is there stays.
    });
    return profile !== undefined;
  }, []);

  useEffect(() => {
    if (userId === undefined) return;
    if (userId === null) return setState({ status: 'signed-out' });
    const saved = Storage.getItemSync(profileKey(userId));
    setState(saved ? { status: 'ready', profile: JSON.parse(saved) } : { status: 'loading' });
    void load(userId);
    // The name or picture may have changed in another app.
    const appState = AppState.addEventListener('change', (next) => void (next === 'active' && load(userId)));
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- It counts loads and points to no element.
      newest.current++;
      appState.remove();
    };
  }, [userId, load]);

  const reload = useCallback(async () => (userId ? load(userId) : true), [userId, load]);

  const session = useMemo(() => ({ ...state, email, reload }), [state, email, reload]);
  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside SessionProvider');
  return session;
}

/** For screens that only show when somebody with a profile is signed in. */
export function useProfile(): Profile | null {
  const session = useSession();
  return session.status === 'ready' ? session.profile : null;
}
