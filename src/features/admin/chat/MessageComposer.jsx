import { AtSign, Hash, Paperclip, Send, X } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useAsyncData } from '@/hooks/useAsyncData';
import { ATTACHMENTS, getUserName } from './attachments';

const EMPTY_DRAFT = { content: '', attachment: null, tags: [] };
const getTitle = (item) => item.name || item.title || item.email;

/** The message box, with one attached record and any number of tagged people. */
export default function MessageComposer({ staff, isSending, onSend, onTyping }) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [picker, setPicker] = useState(null); // null, 'tag', or a key of ATTACHMENTS
  const { content, attachment, tags } = draft;
  const isEmpty = !content.trim() && !attachment;
  const update = (changes) => setDraft((current) => ({ ...current, ...changes }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (isEmpty || isSending) return;
    setDraft(EMPTY_DRAFT);
    const isSent = await onSend({
      content,
      context_type: attachment?.type ?? null,
      context_id: attachment?.id ?? null,
      context_data: attachment ? { name: attachment.name } : null,
      tagged_users: tags,
    });
    if (!isSent) setDraft(draft);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) handleSubmit(event);
  }

  return (
    <>
      {picker === 'tag' && (
        <PickerPanel title="Tag a User" onClose={() => setPicker(null)}>
          {staff.map((person) => (
            <PickerItem
              key={person.id}
              title={person.email}
              subtitle={person.role}
              isSelected={tags.includes(person.id)}
              onClick={() => {
                update({ tags: [...new Set([...tags, person.id])] });
                setPicker(null);
              }}
            />
          ))}
        </PickerPanel>
      )}
      {picker && picker !== 'tag' && (
        <AttachmentPicker
          type={picker}
          onClose={() => setPicker(null)}
          onPick={(item) => {
            update({ attachment: { type: picker, id: item.id, name: getTitle(item) } });
            setPicker(null);
          }}
        />
      )}

      <div className="p-4 bg-white border-t border-sage-200 space-y-3">
        {(attachment || tags.length > 0) && (
          <div className="flex flex-wrap gap-2">
            {attachment && (
              <Chip icon={Hash} className="bg-sage-100 text-sage-700" onRemove={() => update({ attachment: null })}>
                <span className="capitalize">{attachment.type}:</span> {attachment.name}
              </Chip>
            )}
            {tags.map((id) => (
              <Chip
                key={id}
                icon={AtSign}
                className="bg-sage-50 text-sage-700"
                onRemove={() => update({ tags: tags.filter((tag) => tag !== id) })}
              >
                {getUserName(staff.find((person) => person.id === id))}
              </Chip>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="flex flex-col gap-2">
            <div className="relative group">
              <button
                type="button"
                aria-label="Attach a record"
                className="p-2 text-stone-600 hover:bg-sage-50 rounded-full transition-colors"
              >
                <Paperclip size={20} />
              </button>
              <div className="absolute bottom-full left-0 bg-white rounded-lg border border-sage-200 p-1 hidden group-hover:block group-focus-within:block w-32">
                {Object.keys(ATTACHMENTS).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPicker(type)}
                    className="block w-full text-left px-3 py-2 text-[15px] text-stone-600 hover:bg-sage-50 rounded capitalize"
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPicker('tag')}
              aria-label="Tag a person"
              className="p-2 text-stone-600 hover:bg-sage-50 rounded-full transition-colors"
            >
              <AtSign size={20} />
            </button>
          </div>

          <textarea
            value={content}
            onChange={(event) => {
              update({ content: event.target.value });
              onTyping();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 bg-sage-50 border border-sage-200 rounded-lg px-3 py-2 text-[15px] focus:outline-none focus:ring-2 focus:ring-sage-500 resize-none h-20"
          />
          <button
            type="submit"
            disabled={isSending || isEmpty}
            aria-label="Send"
            className="self-end p-2 bg-sage-900 text-white rounded-full hover:bg-sage-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </>
  );
}

function AttachmentPicker({ type, onClose, onPick }) {
  const loader = useCallback(() => ATTACHMENTS[type].load(), [type]);
  const { data: items } = useAsyncData(loader, []);
  return (
    <PickerPanel title={`Select ${type}`} onClose={onClose}>
      {items.map((item) => (
        <PickerItem key={item.id} title={getTitle(item)} subtitle={item.id} onClick={() => onPick(item)} />
      ))}
    </PickerPanel>
  );
}

function PickerPanel({ title, onClose, children }) {
  return (
    <div className="absolute inset-0 bg-white/95 z-10 p-4 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-sage-900 capitalize">{title}</h3>
        <button type="button" onClick={onClose} aria-label="Close" className="text-stone-600">
          <X size={20} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto space-y-2">{children}</div>
    </div>
  );
}

function PickerItem({ title, subtitle, isSelected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left p-3 rounded-lg border border-sage-200 hover:bg-sage-50 transition-colors flex items-center justify-between"
    >
      <span className="min-w-0">
        <span className="block font-medium text-sage-900">{title}</span>
        <span className="block text-[15px] text-stone-600 truncate">{subtitle}</span>
      </span>
      {isSelected && <span className="text-sage-600 text-[15px] font-bold">Selected</span>}
    </button>
  );
}

function Chip({ icon: Icon, className, onRemove, children }) {
  return (
    <div className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[15px] font-medium ${className}`}>
      <Icon size={10} />
      <span>{children}</span>
      <button type="button" onClick={onRemove} aria-label="Remove" className="hover:text-red-500 ml-1">
        <X size={10} />
      </button>
    </div>
  );
}
