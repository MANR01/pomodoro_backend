export interface SkillStatsRow {
  skillId: string;
  name: string;
  archivedAt: Date | null;
  totalFocusedMinutes: string;
  completedSessions: string;
  partialSessions: string;
  cancelledSessions: string;
  totalSessions: string;
}
