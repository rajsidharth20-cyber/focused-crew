/** Keep fractional saved minutes until the final display; pausing does not erase work. */
export function studyTargetProgress(savedMinutes: number, elapsedSeconds: number, hasTimer: boolean, targetMinutes: number) {
  const achievedSeconds = Math.max(0, savedMinutes * 60) + (hasTimer ? Math.max(0, elapsedSeconds) : 0);
  const achievedMinutes = Math.floor(achievedSeconds / 60);
  const remainingMinutes = Math.max(0, Math.ceil(targetMinutes - achievedSeconds / 60));
  const percent = Math.min(100, Math.floor(achievedSeconds / (targetMinutes * 60) * 100));
  return { achievedMinutes, remainingMinutes, percent };
}

export function validStudyTarget(minutes: number) {
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440;
}