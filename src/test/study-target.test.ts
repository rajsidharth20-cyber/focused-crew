import { describe, expect, it } from 'vitest';
import { studyTargetProgress, validStudyTarget } from '@/lib/study-target';

describe('daily study target', () => {
  it('includes elapsed work while a session is paused', () => {
    expect(studyTargetProgress(60, 1800, true, 120)).toEqual({ achievedMinutes: 90, remainingMinutes: 30, percent: 75 });
  });
  it('does not claim completion before the target is reached', () => {
    expect(studyTargetProgress(29.5, 0, false, 30)).toEqual({ achievedMinutes: 29, remainingMinutes: 1, percent: 98 });
  });
  it('caps progress but retains extra achieved time', () => {
    expect(studyTargetProgress(180, 0, false, 120)).toEqual({ achievedMinutes: 180, remainingMinutes: 0, percent: 100 });
  });
  it('does not add an ended timer to the saved session', () => {
    expect(studyTargetProgress(60, 3600, false, 120).achievedMinutes).toBe(60);
  });
  it('accepts targets from one minute to 24 hours only', () => {
    expect([0, NaN, 1441, 1.5].map(validStudyTarget)).toEqual([false, false, false, false]);
    expect([1, 120, 1440].map(validStudyTarget)).toEqual([true, true, true]);
  });
});