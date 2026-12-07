export interface SkillDetailStatsRow {
  totalFocusedMinutes: string;
  completedSessions: string;
  partialSessions: string;
  cancelledSessions: string;
  totalSessions: string;
  averageFocusedMinutes: string | null;
  lastFinishedAt: Date | string | null;
}
