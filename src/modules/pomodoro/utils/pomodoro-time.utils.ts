export const MAX_PAUSE_SECONDS = 10 * 60;

export function calculateBreakMinutes(focusedMinutes: number): number {
  if (focusedMinutes <= 30) return 5;
  if (focusedMinutes <= 60) return 10;
  if (focusedMinutes <= 90) return 15;
  return 20;
}

export function elapsedSeconds(startedAt: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
}
