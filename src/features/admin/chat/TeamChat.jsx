import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROLES } from '@/config/roles';
import { CARD } from '@/features/admin/components/formStyles';
import PageHeader from '@/features/admin/components/PageHeader';
import { useAuth } from '@/features/auth/authContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/cn';
import { getMessages, joinChatRoom, sendMessage } from '@/services/messages';
import { getProfiles } from '@/services/profiles';
import { ATTACHMENTS, getUserName } from './attachments';
import ChatMessage from './ChatMessage';
import MessageComposer from './MessageComposer';

const TYPING_MS = 3000;

/** Staff chat: live messages, who is online, tagging and record links. */
export default function TeamChat() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { data: messages, loading, reload } = useAsyncData(getMessages, []);
  const { data: staff } = useAsyncData(getProfiles, []);
  const [pending, setPending] = useState(null);
  const { online, typing, sendTyping } = useChatRoom(user, reload);
  const listEnd = useRef(null);

  useEffect(() => {
    listEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, pending]);

  /** Shows the message straight away. Resolves to false when it could not be saved. */
  async function handleSend(draft) {
    setPending({
      ...draft,
      id: 'pending',
      sender: { email: user.email },
      created_at: new Date().toISOString(),
    });
    try {
      await sendMessage(draft);
      await reload();
      return true;
    } catch (error) {
      console.error('Send error:', error);
      alert('Failed to send message');
      return false;
    } finally {
      setPending(null);
    }
  }

  function openAttachment(type, id) {
    const { getPath, roles } = ATTACHMENTS[type] ?? {};
    if (!roles?.includes(profile?.role ?? ROLES.USER)) {
      alert('Access Restricted: You do not have permission to view this item.');
      return;
    }
    navigate(getPath(id));
  }

  return (
    <>
      <PageHeader title="Team chat" />
      <div className={cn(CARD, 'relative flex h-[calc(100dvh-16rem)] min-h-[26rem] flex-col overflow-hidden')}>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-sage-50">
          {loading && <p className="text-center text-stone-600 text-[15px]">Loading messages...</p>}

          {online.length > 0 && (
            <div className="flex items-center gap-2 mb-2 px-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sage-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-sage-500" />
              </span>
              <p className="text-[15px] text-stone-600">
                {online.length} online: {online.map(getUserName).join(', ')}
              </p>
            </div>
          )}

          {[...messages, ...(pending ? [pending] : [])].map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              staff={staff}
              isPending={message === pending}
              onOpenAttachment={openAttachment}
            />
          ))}

          {typing.length > 0 && (
            <div className="text-[15px] text-stone-600 italic ml-2 animate-pulse">
              {typing.map(getUserName).join(', ')} is typing...
            </div>
          )}
          <div ref={listEnd} />
        </div>

        <MessageComposer staff={staff} isSending={Boolean(pending)} onSend={handleSend} onTyping={sendTyping} />
      </div>
    </>
  );
}

/** Joins the live room while the chat is open. */
function useChatRoom(user, onMessage) {
  const [online, setOnline] = useState([]);
  const [typing, setTyping] = useState([]);
  const room = useRef(null);
  const { id, email } = user;

  useEffect(() => {
    const timers = new Set();
    room.current = joinChatRoom(
      { id, email },
      {
        onMessage,
        onOnline: setOnline,
        onTyping: (person) => {
          setTyping((people) => (people.some((other) => other.id === person.id) ? people : [...people, person]));
          timers.add(
            setTimeout(() => setTyping((people) => people.filter((other) => other.id !== person.id)), TYPING_MS),
          );
        },
      },
    );
    return () => {
      timers.forEach(clearTimeout);
      room.current.leave();
    };
  }, [id, email, onMessage]);

  const sendTyping = useCallback(() => room.current?.sendTyping(), []);
  return { online, typing, sendTyping };
}
