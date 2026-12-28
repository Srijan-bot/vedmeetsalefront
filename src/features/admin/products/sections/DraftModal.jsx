import { useState } from 'react';
import Button from '@/components/Button';
import Modal from '@/components/Modal';
import { stripHtml } from '@/lib/products';

const LABELS = {
  meta_description: 'Short introduction',
  description: 'Description',
  benefits: 'Benefits',
  seo_title: 'Title on Google',
  meta_keywords: 'Search words',
};

/** Without tags, but with each paragraph and benefit on its own line. */
const toPreview = (text) => text.split(/\n|<br>|<\/p>/).map(stripHtml).filter(Boolean).join('\n');

/** Shows drafted texts beside a product that has texts already. Only the ticked ones replace what is there. */
export default function DraftModal({ draft, isFilled, onUse, onClose }) {
  const [chosen, setChosen] = useState(() => Object.keys(draft).filter((name) => !isFilled(name)));
  const toggle = (name) => setChosen((current) => (current.includes(name) ? current.filter((other) => other !== name) : [...current, name]));

  return (
    <Modal title="Choose what to use" onClose={onClose} className="sm:max-w-2xl">
      <p className="text-base leading-relaxed text-stone-600">
        Ticked texts go into the form. Nothing is saved until you save the product, so check every line against the pack first.
      </p>
      <ul className="mt-4 divide-y divide-sage-200 border-y border-sage-200">
        {Object.entries(draft).map(([name, text]) => (
          <li key={name}>
            <label className="flex cursor-pointer items-start gap-4 py-4">
              <input type="checkbox" checked={chosen.includes(name)} onChange={() => toggle(name)} className="mt-1 h-5 w-5 shrink-0 accent-sage-800" />
              <span className="min-w-0">
                <span className="block text-base font-semibold text-sage-900">{LABELS[name]}</span>
                {isFilled(name) && <span className="block text-[15px] text-saffron-900">Replaces the text you have now</span>}
                <span className="mt-1 block whitespace-pre-line break-words text-base leading-relaxed text-stone-700">{toPreview(text)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        size="lg"
        className="mt-5 w-full"
        disabled={!chosen.length}
        onClick={() => onUse(Object.fromEntries(chosen.map((name) => [name, draft[name]])))}
      >
        Put into the form
      </Button>
    </Modal>
  );
}
