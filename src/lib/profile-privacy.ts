import type { ProfileOverview } from '@/hooks/use-follows';

/** Presentation safeguard only; database authorization remains authoritative. */
export function profileForViewer(profile: ProfileOverview | null, viewerId?: string): ProfileOverview | null {
  if (!profile || profile.id === viewerId) return profile;
  const { top_subjects: _subjects, ...overview } = profile;
  return overview;
}