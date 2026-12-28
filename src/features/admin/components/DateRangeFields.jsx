/** Two date inputs. onChange gets { startDate } or { endDate }, as yyyy-mm-dd or ''. */
export default function DateRangeFields({ startDate, endDate, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[15px] text-stone-600">
      <input
        type="date"
        aria-label="From this day"
        value={startDate}
        max={endDate || undefined}
        onChange={(event) => onChange({ startDate: event.target.value })}
        className="field w-auto min-w-0 flex-1 px-3 sm:flex-none"
      />
      to
      <input
        type="date"
        aria-label="Until this day"
        value={endDate}
        min={startDate || undefined}
        onChange={(event) => onChange({ endDate: event.target.value })}
        className="field w-auto min-w-0 flex-1 px-3 sm:flex-none"
      />
    </div>
  );
}
