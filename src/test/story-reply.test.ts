import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendStoryReply } from '@/lib/story-reply';
import type { Story } from '@/hooks/use-feed';

const mocks = vi.hoisted(() => ({ insert: vi.fn(), single: vi.fn(), push: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert: mocks.insert }) } }));
vi.mock('@/lib/push', () => ({ sendPush: mocks.push }));
const story: Story = { id: 'story', user_id: 'friend', caption: 'Study done', image_url: null,
  background: null, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 86400000).toISOString() };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockReturnValue({ select: () => ({ single: mocks.single }) });
  mocks.single.mockResolvedValue({ data: { id: 'saved-message' }, error: null });
});
describe('story replies use existing private chat', () => {
  it('saves the reply to the story owner with context and notifies only after saving', async () => {
    expect(await sendStoryReply('viewer', story, ' Great work! ')).toBe('saved-message');
    expect(mocks.insert).toHaveBeenCalledWith({ sender_id: 'viewer', receiver_id: 'friend',
      message: 'Replied to your story: “Study done”\n\nGreat work!' });
    expect(mocks.push).toHaveBeenCalledWith(expect.objectContaining({ userIds: ['friend'],
      category: 'direct_messages', dedupeKey: 'saved-message', url: '/chat/viewer' }));
  });
  it('never notifies or reports success when existing chat policies reject the reply', async () => {
    mocks.single.mockResolvedValue({ data: null, error: { message: 'denied' } });
    await expect(sendStoryReply('viewer', story, 'Hello')).rejects.toThrow('Could not send');
    expect(mocks.push).not.toHaveBeenCalled();
  });
  it('does not send replies to yourself', async () => {
    await expect(sendStoryReply('friend', story, 'Hello')).rejects.toThrow('own story');
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('rejects an expired story without sending', async () => {
    await expect(sendStoryReply('viewer', { ...story, expires_at: '2020-01-01' }, 'Hi')).rejects.toThrow('expired');
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});