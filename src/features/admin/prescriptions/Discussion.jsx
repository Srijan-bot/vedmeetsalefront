import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/Button';
import { cn } from '@/lib/cn';

/** Questions and answers between the customer and staff. */
export default function Discussion({ queries, userId, onReply }) {
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      await onReply(reply);
      setReply('');
    } catch (error) {
      console.error('Error sending reply:', error);
      alert('Failed to send reply');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-sage-200 p-4 h-[300px] flex flex-col">
      <h3 className="font-bold text-sage-900 mb-2 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-saffron-500" /> Discussion
      </h3>
      <div className="flex-1 overflow-y-auto space-y-3 mb-3 p-3 bg-sage-50 rounded-lg border border-sage-200">
        {queries.length === 0 && (
          <div className="flex items-center justify-center h-full text-stone-600 text-[15px]">No questions yet.</div>
        )}
        {queries.map((query) => {
          const isMine = query.user_id === userId;
          return (
            <div key={query.id} className={cn('flex flex-col max-w-[85%] items-start', isMine && 'ml-auto items-end')}>
              <p
                className={cn(
                  'p-3 rounded-lg text-[15px]',
                  isMine
                    ? 'bg-sage-100 text-sage-900 rounded-br-none'
                    : 'bg-white border border-sage-200 text-stone-800 rounded-bl-none',
                )}
              >
                {query.message}
              </p>
              <span className="text-[15px] text-stone-600 mt-1">{new Date(query.created_at).toLocaleString()}</span>
            </div>
          );
        })}
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={reply}
          onChange={(event) => setReply(event.target.value)}
          placeholder="Type a reply..."
          aria-label="Reply"
          className="flex-1 min-w-0 border border-sage-200 rounded-lg px-3 py-2 text-[15px] focus:outline-none focus:ring-1 focus:ring-sage-400"
        />
        <Button size="sm" type="submit" disabled={sending}>Send</Button>
      </form>
    </div>
  );
}
