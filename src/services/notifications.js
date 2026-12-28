import { supabase } from '@/lib/supabase';
import { getCurrentUser } from './auth';
import { unwrap, unwrapOr } from './query';
import { openChannel } from './realtime';

export async function getNotifications(limit = 20) {
  const user = await getCurrentUser();
  if (!user) return [];
  const result = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit);
  return unwrapOr([], 'notifications', result);
}

/** Logged rather than thrown: a failed notification must not undo the action behind it. */
export async function addNotification(notification) {
  const { error } = await supabase.from('notifications').insert([notification]);
  if (error) console.error('Error creating notification:', error);
}

export async function markNotificationAsRead(id) {
  unwrap(await supabase.from('notifications').update({ is_read: true }).eq('id', id));
}

export async function markAllNotificationsAsRead() {
  const user = await getCurrentUser();
  if (!user) return;
  unwrap(await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id));
}

/** Calls back with each new notification as it arrives. Returns an unsubscribe function. */
export function onNotification(userId, callback) {
  const { close } = openChannel('public:notifications', (channel) =>
    channel
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        ({ new: notification }) => callback(notification),
      )
      .subscribe(),
  );
  return close;
}
