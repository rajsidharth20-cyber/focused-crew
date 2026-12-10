import { supabase } from '@/integrations/supabase/client';
import { afterPaint } from '@/lib/after-paint';
import type { RealtimePostgresChangesPayload, RealtimeChannel } from '@supabase/supabase-js';

type Table = 'posts' | 'stories' | 'friendships' | 'group_members' | 'messages' | 'active_timers' | 'audio_call_signals';
type Listener = (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void;
type Shared = { channel: RealtimeChannel; listeners: Map<Table, Set<Listener>>; reconnects: Set<() => void>; count: number; cancel: () => void };
const channels = new Map<string, Shared>();

/** One connection subscription per user, independent of which views are mounted. */
export function onUserEvent(userId: string, table: Table, listener: Listener, onReconnect?: () => void) {
  let shared = channels.get(userId);
  if (!shared) {
    const listeners = new Map<Table, Set<Listener>>();
    const reconnects = new Set<() => void>();
    let channel = supabase.channel(`user-events-${userId}`);
    const tables: Table[] = ['posts', 'stories', 'friendships', 'group_members', 'messages', 'active_timers', 'audio_call_signals'];
    for (const name of tables) {
      const options = { event: '*' as const, schema: 'public' as const, table: name,
        ...(name === 'active_timers' ? { filter: `user_id=eq.${userId}` } : {}),
        ...(name === 'audio_call_signals' ? { filter: `receiver_id=eq.${userId}` } : {}),
      };
      channel = channel.on('postgres_changes', options, payload => {
        if (name === 'messages' && payload.eventType !== 'DELETE') {
          const row = payload.new as Record<string, unknown>;
          if (row.sender_id !== userId && row.receiver_id !== userId) return;
        }
        listeners.get(name)?.forEach(fn => fn(payload as RealtimePostgresChangesPayload<Record<string, unknown>>));
      });
    }
    let subscribed = false;
    shared = { channel, listeners, reconnects, count: 0, cancel: afterPaint(() => {
      channel.subscribe(status => {
        if (status !== 'SUBSCRIBED') return;
        if (subscribed) reconnects.forEach(fn => fn());
        subscribed = true;
      });
    }) };
    channels.set(userId, shared);
  }
  const current = shared;
  const set = current.listeners.get(table) ?? new Set<Listener>();
  set.add(listener);
  current.listeners.set(table, set);
  current.count++;
  if (onReconnect) current.reconnects.add(onReconnect);
  return () => {
    set.delete(listener);
    if (onReconnect) current.reconnects.delete(onReconnect);
    current.count--;
    if (current.count === 0) {
      current.cancel();
      channels.delete(userId);
      void supabase.removeChannel(current.channel);
    }
  };
}