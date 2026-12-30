export enum OnboardingStatus {
  Pending = 'pending',
  Completed = 'completed',
  Skipped = 'skipped',
}

export type OnboardingResolution =
  OnboardingStatus.Completed | OnboardingStatus.Skipped;
