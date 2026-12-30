/**
 * Turns what WhatsApp sends into simple events. No database calls.
 *   { type: 'message', id, phone, userId, name, at, text, replyId, contextId, media, isUnreadable }
 *   { type: 'status', id, status, error }
 *   { type: 'echo', id, phone, userId, at, text }   typed by staff in the WhatsApp Business app
 */
const MEDIA = ['image', 'document'];
/** A reaction, a changed number, and an edited or deleted message are nothing to answer. */
const IGNORED = ['reaction', 'system', 'edit', 'revoke'];
const isForUs = ({ id, type, group_id: group }) => Boolean(id) && !group && !IGNORED.includes(type);

function readContent(message) {
  const { type } = message;
  if (type === 'text') return { text: message.text?.body ?? '' };
  if (type === 'interactive') {
    const reply = message.interactive?.button_reply ?? message.interactive?.list_reply;
    return { text: reply?.title ?? '', replyId: reply?.id };
  }
  if (type === 'button') return { text: message.button?.text ?? '', replyId: message.button?.payload };
  if (MEDIA.includes(type)) {
    const { id, mime_type: mimeType, filename, caption } = message[type] ?? {};
    return { text: caption ?? '', media: { id, mimeType: String(mimeType ?? '').split(';')[0], name: filename ?? null } };
  }
  if (type === 'location') {
    const { latitude, longitude, name, address } = message.location ?? {};
    return { text: [name, address, `https://maps.google.com/?q=${latitude},${longitude}`].filter(Boolean).join(', '), isLocation: true };
  }
  // Voice notes, videos, stickers and what comes next.
  return { text: '', isUnreadable: true, kind: type };
}

const toTime = (seconds) => new Date(Number(seconds) * 1000 || Date.now()).toISOString();

export function readEvents(payload, phoneId) {
  const events = [];
  for (const { changes = [] } of payload?.entry ?? []) {
    for (const { field, value } of changes) {
      if (!value || (phoneId && value.metadata?.phone_number_id && value.metadata.phone_number_id !== phoneId)) continue;
      const contacts = value.contacts ?? [];
      const findProfile = (message) => contacts.find(({ wa_id: phone, user_id: userId }) => (phone && phone === message.from) || (userId && userId === message.from_user_id)) ?? contacts[0];

      if (field === 'messages') {
        for (const message of (value.messages ?? []).filter(isForUs)) {
          const profile = findProfile(message);
          events.push({
            type: 'message',
            id: message.id,
            phone: message.from || profile?.wa_id || null,
            userId: message.from_user_id ?? profile?.user_id ?? null,
            name: profile?.profile?.name ?? null,
            at: toTime(message.timestamp),
            contextId: message.context?.id ?? null,
            ...readContent(message),
          });
        }
        for (const { id, status, errors } of value.statuses ?? []) events.push({ type: 'status', id, status, error: errors?.[0] ?? null });
      }
      if (field === 'smb_message_echoes') {
        for (const message of (value.message_echoes ?? []).filter(isForUs)) {
          events.push({ type: 'echo', id: message.id, phone: message.to ?? null, userId: message.to_user_id ?? null, at: toTime(message.timestamp), ...readContent(message) });
        }
      }
    }
  }
  return events;
}
