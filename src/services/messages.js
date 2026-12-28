import { supabase } from '@/lib/supabase';
import { requireUser } from './auth';
import { addNotification } from './notifications';
import { unwrap, unwrapOr } from './query';
import { openChannel } from './realtime';

/** Latest staff chat messages, oldest first, each with its sender's email and role. */
export async function getMessages(limit = 50) {
  const messages = unwrapOr(
    [],
    'messages',
    await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(limit),
  );
  if (!messages?.length) return [];

  const senderIds = [...new Set(messages.map((message) => message.sender_id))];
  const { data: profiles } = await supabase.from('profiles').select('id, email, role').in('id', senderIds);
  const senders = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  return messages
    .map((message) => ({ ...message, sender: senders.get(message.sender_id) ?? { email: 'unknown' } }))
    .reverse();
}

/** Saves a chat message and notifies everyone tagged in it. */
export async function sendMessage({ content, context_type, context_id, context_data, tagged_users }) {
  const user = await requireUser();
  const row = { sender_id: user.id, content, context_type, context_id, context_data, tagged_users };
  const [message] = unwrap(await supabase.from('messages').insert([row]).select());

  const senderName = user.email?.split('@')[0] || 'Someone';
  await Promise.all(
    (tagged_users ?? []).map((userId) =>
      addNotification({
        user_id: userId,
        type: 'tag',
        content: `${senderName} tagged you in a message`,
        link: '/admin/chat',
        data: { message_id: message.id, sender_id: user.id },
      }),
    ),
  );
  return message;
}

/**
 * Joins the live staff chat as `user`.
 *   onMessage()        a message was saved, by anyone
 *   onOnline(people)   who is in the chat now, as [{ id, email }]
 *   onTyping(person)   someone is typing
 */
export function joinChatRoom(user, { onMessage, onOnline, onTyping }) {
  const me = { id: user.id, email: user.email };

  const room = openChannel('public:chat_room', (channel) =>
    channel
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, onMessage)
      .on('presence', { event: 'sync' }, () => {
        // One entry per open window; the first is enough to name the person.
        onOnline(Object.values(channel.presenceState()).map(([person]) => person));
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => onTyping(payload))
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') channel.track({ ...me, online_at: new Date().toISOString() });
      }),
  );

  return {
    sendTyping: () => room.getChannel()?.send({ type: 'broadcast', event: 'typing', payload: me }),
    leave: room.close,
  };
}
