import { useId, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * A text field that offers known entries while typing. Anything else can still be typed.
 * `options` are { key, title, text }, already filtered by what was typed. The other props go to the input.
 */
export default function SuggestInput({ options, onPick, onChange, onBlur, listLabel, className, ...input }) {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const isShown = isOpen && options.length > 0;

  function close() {
    setIsOpen(false);
    setActive(-1);
  }

  function pick(option) {
    close();
    onPick(option);
  }

  function handleKeyDown(event) {
    if (!isShown) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? active + 1 : active - 1;
      setActive(next < 0 ? options.length - 1 : next % options.length);
    } else if (event.key === 'Enter' && options[active]) {
      event.preventDefault();
      pick(options[active]);
    } else if (event.key === 'Escape') {
      event.stopPropagation(); // closes the list, not the window around it
      close();
    }
  }

  return (
    <div className="relative">
      <input
        type="text"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isShown}
        aria-controls={isShown ? listId : undefined}
        aria-activedescendant={isShown && active >= 0 ? `${listId}-${active}` : undefined}
        {...input}
        onChange={(event) => {
          setIsOpen(true);
          setActive(-1);
          onChange(event);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={(event) => {
          close();
          onBlur?.(event);
        }}
        onKeyDown={handleKeyDown}
        className={cn('field', className)}
      />
      {isShown && (
        <ul
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-lg border border-sage-300 bg-white py-1 shadow-lg"
        >
          {options.map((option, index) => (
            <li
              key={option.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()} // the field keeps the focus, so the list stays until the click
              onClick={() => pick(option)}
              className={cn('cursor-pointer px-4 py-2.5 hover:bg-sage-100', index === active && 'bg-sage-100')}
            >
              <span className="block text-base font-medium leading-snug text-sage-900">{option.title}</span>
              {option.text && <span className="block text-[15px] leading-snug text-stone-600">{option.text}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
