import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
const mock = vi.hoisted(() => ({ work: [] as (() => void)[], read: vi.fn().mockResolvedValue({ data: [], error: null }) }));
vi.mock('@/lib/after-paint', () => ({ afterPaint: (fn: () => void) => { mock.work.push(fn); return () => { mock.work = mock.work.filter(work => work !== fn); }; } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'owner' }, isGuest: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const q = { select: () => q, eq: () => q, order: () => q, limit: () => q, then: (resolve: (value: unknown) => void) => mock.read().then(resolve) }; return q;
} } }));
import { useLatestAnnouncement, useReadIds } from '@/hooks/use-announcements';
afterEach(() => { cleanup(); mock.work = []; vi.clearAllMocks(); });
it('does not read announcement badges during the first paint and deduplicates multiple consumers', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => { useLatestAnnouncement(); useReadIds(); return { latest: useLatestAnnouncement(), reads: useReadIds() }; }, { wrapper });
  expect(mock.read).not.toHaveBeenCalled();
  await act(async () => mock.work.forEach(fn => fn()));
  await waitFor(() => expect(result.current.reads.isSuccess).toBe(true));
  expect(result.current.latest.isSuccess).toBe(true);
  expect(mock.read).toHaveBeenCalledTimes(2);
});
