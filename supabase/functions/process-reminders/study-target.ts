import { plannerDay, type Reminder } from './logic.ts';

/** Target-based candidates for the existing scheduler's preference and atomic-claim pipeline. */
export function studyTargetReminders(input: {
  userId: string; now: Date; tz: string; dayStartHour: number;
  targetMinutes: number; studiedSeconds: number;
}): Reminder[] {
  const { targetMinutes } = input;
  if (!Number.isInteger(targetMinutes) || targetMinutes < 1 || targetMinutes > 1440) return [];
  const day = plannerDay(input.now, input.tz, input.dayStartHour);
  const seconds = Math.max(0, input.studiedSeconds);
  const remaining = Math.max(0, Math.ceil(targetMinutes - seconds / 60));
  const ttlSeconds = Math.max(1, Math.min(3 * 3600, Math.floor((day.end.getTime() - input.now.getTime()) / 1000)));
  if (!remaining) return [{
    user_id: input.userId, category: 'goal_completion', title: 'Daily study target achieved 🎉',
    body: `You reached your ${(targetMinutes / 60).toFixed(2)}h target. Every focused minute paid off!`,
    url: '/', dedupe_key: `${input.userId}:goal_completion:study-target-${day.day}`, ttlSeconds,
  }];
  if (day.localHour < 16) return [];
  const slot = day.localHour < 20 ? 'afternoon' : 'evening';
  return [{
    user_id: input.userId, category: 'study_reminders',
    title: slot === 'afternoon' ? 'A little focus goes a long way' : 'You can still move closer to your target',
    body: `${Math.floor(seconds / 60)} of ${targetMinutes} minutes achieved. ${remaining} minutes to go — take it one session at a time.`,
    url: '/', dedupe_key: `${input.userId}:study_reminders:study-target-${day.day}-${slot}`, ttlSeconds,
  }];
}