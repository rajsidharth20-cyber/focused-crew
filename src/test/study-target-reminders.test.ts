import { describe, expect, it } from 'vitest';
import { studyTargetReminders } from '../../supabase/functions/process-reminders/study-target';

const reminders = (hour: number, studiedSeconds = 3600, targetMinutes = 120) => studyTargetReminders({
  userId: 'owner', now: new Date(`2026-12-14T${String(hour).padStart(2, '0')}:00:00Z`),
  tz: 'UTC', dayStartHour: 3, targetMinutes, studiedSeconds,
});
describe('target motivation schedule', () => {
  it('nudges once per afternoon/evening slot with stable deduplication keys', () => {
    expect(reminders(15)).toEqual([]);
    expect(reminders(16)[0].dedupe_key).toBe(reminders(19)[0].dedupe_key);
    expect(reminders(20)[0].dedupe_key).toBe(reminders(23)[0].dedupe_key);
    expect(reminders(16)[0].dedupe_key).not.toBe(reminders(20)[0].dedupe_key);
    expect(reminders(16)[0].body).toContain('60 minutes to go');
  });
  it('celebrates achievement instead of nudging with one stable daily key', () => {
    expect(reminders(12, 7200)[0].category).toBe('goal_completion');
    expect(reminders(12, 7200)[0].dedupe_key).toBe(reminders(21, 8000)[0].dedupe_key);
    expect(reminders(20, 7199)[0].category).toBe('study_reminders');
  });
  it('never uses an invalid or absent target', () => {
    expect(reminders(20, 0, 0)).toEqual([]);
    expect(reminders(20, 0, 1441)).toEqual([]);
  });
  it('honors the saved timezone and planner day boundary', () => {
    const result = studyTargetReminders({userId: 'owner', now: new Date('2026-12-14T21:00:00Z'), tz: 'Asia/Kolkata', dayStartHour: 3, targetMinutes: 120, studiedSeconds: 7200});
    expect(result[0].dedupe_key).toContain('study-target-2026-12-14');
    expect(result[0].ttlSeconds).toBe(1800);
  });
});