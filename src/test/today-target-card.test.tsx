import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TodayProgressCard } from '@/components/home/TodayProgressCard';

vi.mock('@/hooks/use-timer-elapsed', () => ({ useTimerElapsed: () => 1800 }));
afterEach(cleanup);
describe('target editing and paused progress', () => {
  it('converts target hours to saved minutes', () => {
    const change = vi.fn();
    render(<TodayProgressCard minutesToday={0} goalMinutes={120} onGoalChange={change} streak={0} subjectsActive={0} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit daily study target' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Target hours' }), { target: { value: '2.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(change).toHaveBeenCalledWith(150);
  });
  it('rejects empty and oversized hour targets', () => {
    const change = vi.fn();
    render(<TodayProgressCard minutesToday={0} goalMinutes={120} onGoalChange={change} streak={0} subjectsActive={0} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit daily study target' }));
    for (const value of ['', '25']) {
      fireEvent.change(screen.getByRole('spinbutton', { name: 'Target hours' }), { target: { value } });
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    }
    expect(change).not.toHaveBeenCalled();
  });
  it('counts a paused timer toward progress', () => {
    render(<TodayProgressCard minutesToday={60} goalMinutes={120} streak={0} subjectsActive={1}
      timer={{ subjectId: 'math', startedAt: new Date().toISOString(), sessionStartedAt: new Date().toISOString(), accumulatedSeconds: 1800, isRunning: false }} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75');
  });
});