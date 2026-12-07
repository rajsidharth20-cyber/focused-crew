import { describe, expect, it } from 'vitest';
import { profileForViewer } from '@/lib/profile-privacy';
import type { ProfileOverview } from '@/hooks/use-follows';

const profile: ProfileOverview = { id: 'owner', username: 'pilot', full_name: null, bio: null,
  avatar_url: null, is_private: false, is_self: false, can_see: true, follow_status: 'accepted',
  follows_me: true, posts_count: 0, followers_count: 1, following_count: 1, total_minutes: 120,
  week_minutes: 60, sessions_count: 3, top_subjects: [{ name: 'Math', minutes: 120, color: null }] };
describe('profile study privacy', () => {
  it('shows another user study time but never their subject breakdown, even to a follower', () => {
    const result = profileForViewer(profile, 'follower');
    expect(result?.total_minutes).toBe(120);
    expect(result?.week_minutes).toBe(60);
    expect(result).not.toHaveProperty('top_subjects');
    expect(profile.top_subjects).toHaveLength(1);
  });
  it('keeps subject breakdowns for the account owner', () => {
    expect(profileForViewer(profile, 'owner')?.top_subjects?.[0].name).toBe('Math');
  });
  it('does not expose subjects without a known viewer', () => {
    expect(profileForViewer(profile)).not.toHaveProperty('top_subjects');
  });
});