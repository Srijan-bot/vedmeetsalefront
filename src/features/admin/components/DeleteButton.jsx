import { Trash2 } from 'lucide-react';

export default function DeleteButton({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-red-50 hover:text-red-700"
    >
      <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  );
}
