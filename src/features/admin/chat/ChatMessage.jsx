import { Hash } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getUserName } from './attachments';

export default function ChatMessage({ message, staff, isPending, onOpenAttachment }) {
  const time = new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className={cn('flex flex-col items-start', isPending && 'opacity-70')}>
      <div className="flex items-baseline gap-2 mb-1">
        <span className="text-[15px] font-bold text-sage-900">{getUserName(message.sender) || 'Unknown'}</span>
        <span className="text-[15px] text-stone-600">{time}</span>
      </div>

      <div className="bg-white p-3 rounded-lg rounded-tl-none border border-sage-200 max-w-[90%] relative">
        {message.context_type && (
          <button
            type="button"
            onClick={() => onOpenAttachment(message.context_type, message.context_id)}
            className="w-full mb-2 pb-2 border-b border-sage-200 flex items-center gap-2 hover:bg-sage-50 transition-colors p-1 rounded -ml-1 text-left"
          >
            <Hash size={12} className="text-sage-400" />
            <span className="text-[15px] font-bold text-sage-500">{message.context_type}:</span>
            <span className="text-[15px] font-medium text-sage-800 truncate max-w-[150px]">
              {message.context_data?.name || message.context_id}
            </span>
          </button>
        )}

        <p className="text-[15px] text-stone-700 whitespace-pre-wrap">{message.content}</p>

        {message.tagged_users?.length > 0 && (
          <div className="mt-2 text-[15px] text-sage-600 flex flex-wrap gap-1">
            {message.tagged_users.map((id) => (
              <span key={id}>@{getUserName(staff.find((person) => person.id === id)) || 'user'}</span>
            ))}
          </div>
        )}

        {isPending && (
          <span className="absolute bottom-1 right-2 w-2 h-2 rounded-full border border-stone-300 border-t-stone-600 animate-spin" />
        )}
      </div>
    </div>
  );
}
