import { supabase } from '@/integrations/supabase/client';
import { sendPush } from '@/lib/push';
import type { Story } from '@/hooks/use-feed';

/** Uses ordinary private messages, including their contact and restriction policies. */
export async function sendStoryReply(senderId: string, story: Story, draft: string) {
  const reply = draft.trim();
  if (!reply) throw new Error('Enter a reply first.');
  if (reply.length > 2000) throw new Error('Keep your reply under 2,000 characters.');
  if (senderId === story.user_id) throw new Error('You cannot reply to your own story.');
  if (new Date(story.expires_at).getTime() <= Date.now()) throw new Error('This story has expired.');
  const context = story.caption?.trim().slice(0, 200);
  const message = `Replied to your story${context ? `: “${context}”` : ' (photo)'}\n\n${reply}`;
  const { data, error } = await supabase.from('messages')
    .insert({ sender_id: senderId, receiver_id: story.user_id, message }).select('id').single();
  if (error || !data) throw new Error('Could not send your reply. Check that you can message this person and try again.');
  void sendPush({ userIds: [story.user_id], category: 'direct_messages', title: 'Story reply',
    body: message.slice(0, 120), url: `/chat/${senderId}`, dedupeKey: data.id });
  return data.id;
}