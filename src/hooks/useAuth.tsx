import { useState, useEffect, useRef, useCallback, createContext, useContext } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { readStartupSession } from '@/lib/startup-cache';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { afterPaint } from '@/lib/after-paint';

export type SharedProfile = { id: string; username: string | null; theme: string | null; day_start_hour: number | null; timezone: string | null };

interface AuthContextType {
  profile: SharedProfile | null;
  patchProfile: (patch: Partial<SharedProfile>) => void;
  user: User | null;
  session: Session | null;
  loading: boolean;
  username: string | null;
  /** True until the profile's username has been resolved (prevents a false "set your call sign" prompt). */
  usernameLoading: boolean;
  isGuest: boolean;
  setUsername: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterGuestMode: () => void;
}

const AuthContext = createContext<AuthContextType>({
  profile: null,
  patchProfile: () => {},
  user: null,
  session: null,
  loading: true,
  username: null,
  usernameLoading: true,
  isGuest: false,
  setUsername: async () => {},
  signOut: async () => {},
  enterGuestMode: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [startup] = useState(() => {
    const key = `sb-${new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
    const session = readStartupSession(key);
    let guest = false;
    let name = 'Guest';
    try {
      guest = !session && localStorage.getItem('taskpilot_guest') === 'true';
      name = localStorage.getItem('taskpilot_guest_username') || name;
    } catch { /* Storage may be unavailable. */ }
    return { session, guest, name };
  });
  const [user, setUser] = useState<User | null>(startup.session?.user ?? null);
  const [session, setSession] = useState<Session | null>(startup.session);
  const [loading, setLoading] = useState(!startup.session && !startup.guest);
  const [guestUsername, setUsernameState] = useState<string | null>(startup.guest ? startup.name : null);
  const [isGuest, setIsGuest] = useState(startup.guest);
  const isGuestRef = useRef(startup.guest);
  const queryClient = useQueryClient();
  const profileQuery = useQuery({
    queryKey: ['account-profile', user?.id],
    enabled: !!user && !isGuest,
    staleTime: 5 * 60_000,
    retry: 2,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles')
        .select('id,username,theme,day_start_hour,timezone').eq('id', user!.id).maybeSingle();
      if (error) throw error;
      return data as SharedProfile | null;
    },
  });
  const profile = !isGuest && user ? profileQuery.data ?? null : null;
  const username = isGuest ? guestUsername : profile?.username ?? null;
  // Failed/offline profile reads must never show a false call-sign prompt.
  const usernameLoading = !isGuest && !!user && !profileQuery.isSuccess;
  const patchProfile = useCallback((patch: Partial<SharedProfile>) => {
    if (!user) return;
    queryClient.setQueryData<SharedProfile | null>(['account-profile', user.id], previous =>
      previous ? { ...previous, ...patch } : previous);
  }, [user?.id, queryClient]);
  const socialCacheOwner = useRef(user?.id);
  useEffect(() => {
    const previous = socialCacheOwner.current;
    if (previous && previous !== user?.id) {
      void queryClient.cancelQueries({ queryKey: ['social', previous] });
      queryClient.removeQueries({ queryKey: ['social', previous] });
      void queryClient.cancelQueries({ queryKey: ['account-profile', previous] });
      queryClient.removeQueries({ queryKey: ['account-profile', previous] });
    }
    socialCacheOwner.current = user?.id;
  }, [user?.id, queryClient]);

  // Persist IANA timezone for closed-app reminders, including travel/resume.
  useEffect(() => {
    if (!user || isGuest) return;
    let saved: string | null = profile?.timezone ?? null;
    let pending = false;
    const sync = async () => {
      if (document.visibilityState === 'hidden' || pending) return;
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!timezone || timezone === saved) return;
      pending = true;
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: timezone });
        const { error } = await supabase.from('profiles').update({ timezone }).eq('id', user.id);
        if (!error) saved = timezone;
      } finally { pending = false; }
    };
    const resume = () => { sync().catch(() => {}); };
    const cancel = afterPaint(resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    return () => {
      cancel();
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('focus', resume);
    };
  }, [user?.id, isGuest, profile?.timezone]);

  useEffect(() => {
    // Check for guest mode in localStorage
    const guestMode = localStorage.getItem('taskpilot_guest');
    if (guestMode === 'true') {
      isGuestRef.current = true;
      setIsGuest(true);
      setUsernameState(localStorage.getItem('taskpilot_guest_username') || 'Guest');
      setLoading(false);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        isGuestRef.current = false;
        setIsGuest(false);
        localStorage.removeItem('taskpilot_guest');
      } else if (!isGuestRef.current) {
        setUsernameState(null);
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) { setLoading(false); return; }
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        isGuestRef.current = false;
        setIsGuest(false);
        localStorage.removeItem('taskpilot_guest');
      }
      setLoading(false);
    }).catch(() => setLoading(false));

    return () => subscription.unsubscribe();
  }, []);

  const enterGuestMode = () => {
    localStorage.setItem('taskpilot_guest', 'true');
    localStorage.setItem('taskpilot_guest_username', 'Guest');
    isGuestRef.current = true;
    setIsGuest(true);
    setUsernameState('Guest');
  };

  const setUsername = async (name: string) => {
    if (isGuest) {
      localStorage.setItem('taskpilot_guest_username', name);
      setUsernameState(name);
      return;
    }
    if (!user) return;
    const { error } = await supabase.from('profiles').upsert({ id: user.id, username: name });
    if (error) {
      throw new Error(
        error.code === '23505' ? 'That username is already taken.' : error.message
      );
    }
    patchProfile({ username: name });
    if (!profile) void queryClient.invalidateQueries({ queryKey: ['account-profile', user.id] });
  };

  const signOut = async () => {
    if (isGuest) {
      isGuestRef.current = false;
      setIsGuest(false);
      setUsernameState(null);
      localStorage.removeItem('taskpilot_guest');
      localStorage.removeItem('taskpilot_guest_username');
      localStorage.removeItem('taskpilot_guest_data');
      return;
    }
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ profile, patchProfile, user, session, loading, username, usernameLoading, isGuest, setUsername, signOut, enterGuestMode }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
