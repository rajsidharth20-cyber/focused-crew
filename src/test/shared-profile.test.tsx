import { act, renderHook, waitFor, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
const mock = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn(), event: null as null | ((event: string, session: unknown) => void) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }), onAuthStateChange: (fn: typeof mock.event) => { mock.event = fn; return { data: { subscription: { unsubscribe: vi.fn() } } }; } },
  from: () => ({ select: () => ({ eq: (key: string, id: string) => ({ maybeSingle: () => mock.read(id) }) }), update: (value: unknown) => ({ eq: () => { mock.update(value); return Promise.resolve({ error: null }); } }) }),
} }));
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/use-theme';
import { useDayStart } from '@/hooks/use-day-start';
const wrapper = () => { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}><AuthProvider>{children}</AuthProvider></QueryClientProvider>; };
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });
describe('shared account profile', () => {
  it('reads once despite auth hydration and multiple theme/day consumers; updates share the cache', async () => {
    mock.read.mockResolvedValue({ data: { id: 'owner', username: 'Pilot', theme: 'forest', day_start_hour: 5, timezone: 'UTC' }, error: null });
    const { result } = renderHook(() => ({ auth: useAuth(), theme: useTheme(), secondTheme: useTheme(), day: useDayStart(), secondDay: useDayStart() }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.auth.username).toBe('Pilot'));
    expect(mock.read).toHaveBeenCalledTimes(1);
    expect(result.current.theme.theme).toBe('forest');
    expect(result.current.day.hour).toBe(5);
    act(() => result.current.theme.setTheme('ocean'));
    await waitFor(() => expect(result.current.auth.profile?.theme).toBe('ocean'));
    await act(async () => { await result.current.day.setHour(7); });
    await waitFor(() => expect(result.current.secondDay.hour).toBe(7));
    expect(mock.read).toHaveBeenCalledTimes(1);
  });
  it('never carries one account profile into the next account', async () => {
    mock.read.mockImplementation(async (id: string) => ({ data: { id, username: id, theme: 'forest', day_start_hour: 3, timezone: 'UTC' }, error: null }));
    const { result } = renderHook(() => useAuth(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.username).toBe('owner'));
    act(() => mock.event?.('SIGNED_IN', { user: { id: 'other' } }));
    await waitFor(() => expect(result.current.username).toBe('other'));
    expect(mock.read.mock.calls.map(call => call[0])).toEqual(['owner', 'other']);
  });
});
