import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { getEffectiveToday } from '@/lib/day-boundary';
import { writePlannerSnapshot } from '@/lib/startup-cache';
const mock = vi.hoisted(() => ({ user: { id: 'startup-1' }, guest: false, rpc: vi.fn(), from: vi.fn(), insert: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mock.guest ? null : mock.user, isGuest: mock.guest }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mock.rpc, from: mock.from } }));
import { PlannerProvider, usePlannerStore } from '@/hooks/use-planner-store';
import { useStudyStore } from '@/hooks/use-study-store';
import { useStreak } from '@/hooks/use-streak';
const wrapper = ({ children }: { children: ReactNode }) => <PlannerProvider>{children}</PlannerProvider>;
const objective = (id: string, extra = {}) => ({ id, subject_id: 'math', task: id, estimated_minutes: 30, completed: false, progress_notes: [], date: getEffectiveToday(), deadline: null, priority: 'high', recurring_days: null, is_template: false, template_id: null, skipped: false, ...extra });
const planner = () => ({ subjects: [{ id: 'math', name: 'Math', sort_order: 0 }], weekly_targets: [{ id: 'weekly', subject_id: 'math', target: 'Read', completed: false, deadline: null, progress_notes: ['note'] }], objectives: [objective('today'), objective('skipped', { skipped: true })], templates: [], commitments: [{ id: 'c', title: 'Class', start_time: '10:00', end_time: '11:00', type: 'class', date: getEffectiveToday(), recurring_days: null }], events: [{ id: 'e', title: 'Event', event_date: getEffectiveToday(), start_time: '12:00', end_time: null, description: null, recurring_days: null }] });
const study = () => ({ tags: [{ id: 'tag', name: 'Study', color: '#fff' }], sessions: [{ id: 'recent', subject_id: 'math', started_at: new Date().toISOString(), ended_at: new Date().toISOString(), duration_seconds: 1800, type: 'stopwatch' }], older_day_totals: {} as Record<string, number> });
let account = 0;
beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); mock.user = { id: `combined-${++account}` }; mock.guest = false;
  mock.rpc.mockImplementation(async (name: string) => ({ data: name === 'planner_startup' ? planner() : study(), error: null }));
  mock.from.mockImplementation(() => ({ insert: (rows: any[]) => { mock.insert(rows); return { select: async () => ({ data: rows.map(r => ({ ...r, id: 'generated' })), error: null }) }; } }));
});
afterEach(() => { localStorage.clear(); });
describe('combined startup reads', () => {
  it('uses two calls, maps planner/study data and shares study reads across consumers', async () => {
    const { result } = renderHook(() => ({ planner: usePlannerStore(), study: useStudyStore(), second: useStudyStore() }), { wrapper });
    await waitFor(() => expect(result.current.planner.loading || result.current.study.loading).toBe(false));
    expect(mock.rpc.mock.calls.map(c => c[0]).sort()).toEqual(['planner_startup', 'study_startup']);
    expect(mock.from).not.toHaveBeenCalled();
    expect(result.current.planner.dailyObjectives.map(o => o.id)).toEqual(['today']);
    expect(result.current.planner.weeklyTargets[0].progressNotes).toEqual(['note']);
    expect(result.current.planner.commitments[0].startTime).toBe('10:00');
    expect(result.current.planner.events[0].title).toBe('Event');
    expect(result.current.study.sessions[0].durationSeconds).toBe(1800);
    expect(result.current.second.tags[0].name).toBe('Study');
  });
  it('preserves recurring materialization and does not resurrect skipped occurrences', async () => {
    const data = planner(); const dow = new Date(getEffectiveToday() + 'T00:00:00').getDay();
    data.templates = [objective('template-a', { is_template: true, recurring_days: [dow] }), objective('template-b', { is_template: true, recurring_days: [dow] })] as any;
    data.objectives = [objective('hidden', { template_id: 'template-b', skipped: true })];
    mock.rpc.mockResolvedValue({ data, error: null });
    const { result } = renderHook(() => usePlannerStore(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mock.insert).toHaveBeenCalledWith([expect.objectContaining({ template_id: 'template-a', date: getEffectiveToday() })]);
    expect(result.current.dailyObjectives.map(o => o.templateId)).toEqual(['template-a']);
  });
  it('hydrates cached planner immediately and retains it on failed revalidation', async () => {
    writePlannerSnapshot(mock.user.id, getEffectiveToday(), { subjects: [{ id: 'cached', name: 'Cached' }], weeklyTargets: [], dailyObjectives: [], commitments: [], events: [], protocols: [] });
    let finish: (value: any) => void = () => {};
    mock.rpc.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    const { result } = renderHook(() => usePlannerStore(), { wrapper });
    expect(result.current.loading).toBe(false); expect(result.current.subjects[0].name).toBe('Cached');
    await act(async () => { finish({ data: null, error: new Error('offline') }); });
    expect(result.current.subjects[0].name).toBe('Cached');
  });
  it('delivers compact totals together with recent sessions for a 60-day streak', async () => {
    const data = study();
    for (let i = 1; i < 60; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      data.older_day_totals[`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`] = 1800;
    }
    mock.rpc.mockResolvedValue({ data, error: null });
    const { result } = renderHook(() => { const store = useStudyStore(); return { store, streak: useStreak(store.sessions, store.olderDayTotals) }; });
    await waitFor(() => expect(result.current.store.loading).toBe(false));
    expect(result.current.streak.streak).toBe(60); expect(mock.rpc).toHaveBeenCalledTimes(1);
  });
  it('keeps study cache on an offline refresh without losing older streak totals', async () => {
    localStorage.setItem(`fc_study_recent_v2_${mock.user.id}`, JSON.stringify({ tags: [{ id: 'cached-tag', name: 'Cached', color: '#fff' }], sessions: [], cutoff: new Date().toISOString(), at: 0, olderDayTotals: { '2026-01-01': 1800 } }));
    mock.rpc.mockResolvedValue({ data: null, error: new Error('offline') });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useStudyStore());
    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(log).toHaveBeenCalled());
    expect(result.current.tags[0].name).toBe('Cached');
    expect(result.current.olderDayTotals).toEqual({ '2026-01-01': 1800 });
    log.mockRestore();
  });
  it('loads historical detail only on demand and replaces compact totals without duplicating rows', async () => {
    const data = study(); data.older_day_totals = { '2026-01-01': 1800 };
    mock.rpc.mockResolvedValue({ data, error: null });
    const query: any = {};
    for (const method of ['select', 'eq', 'lt', 'gte', 'order', 'range']) query[method] = () => query;
    query.then = (resolve: any) => Promise.resolve({ data: [{ ...data.sessions[0], id: 'older', started_at: '2026-01-01T12:00:00Z' }, data.sessions[0]], error: null }).then(resolve);
    mock.from.mockReturnValue(query);
    const { result } = renderHook(() => useStudyStore());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mock.from).not.toHaveBeenCalled();
    await act(async () => { await result.current.loadHistory(); });
    expect(result.current.sessions.map(s => s.id)).toEqual(['recent', 'older']);
    expect(result.current.olderDayTotals).toEqual({});
    expect(result.current.historyLoaded).toBe(true);
  });
  it('keeps guest records local without any startup server call', async () => {
    mock.guest = true;
    localStorage.setItem('taskpilot_guest_data', JSON.stringify({ subjects: [{ id: 'guest', name: 'Guest Math' }] }));
    localStorage.setItem('taskpilot_guest_study_sessions', JSON.stringify([{ id: 'guest-session', durationSeconds: 60 }]));
    const { result } = renderHook(() => ({ planner: usePlannerStore(), study: useStudyStore() }), { wrapper });
    await waitFor(() => expect(result.current.planner.loading || result.current.study.loading).toBe(false));
    expect(result.current.planner.subjects[0].name).toBe('Guest Math'); expect(result.current.study.sessions[0].id).toBe('guest-session');
    expect(mock.rpc).not.toHaveBeenCalled(); expect(mock.from).not.toHaveBeenCalled();
  });
});
