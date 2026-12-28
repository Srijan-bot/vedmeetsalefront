import { useMemo, useState } from 'react';
import { PERIODS, toDates } from '@/features/admin/sales/salesReport';

/** The days a report covers. `from` and `to` are Date objects, null until both days are chosen; `to` is not included. */
export function usePeriod() {
  const [chosen, setChosen] = useState(PERIODS[0].value); // null for other dates
  const [range, setRange] = useState(PERIODS[0].getRange);
  const { startDate, endDate } = range;
  const dates = useMemo(() => (startDate && endDate ? toDates({ startDate, endDate }) : { from: null, to: null }), [startDate, endDate]);

  return {
    ...dates,
    range,
    chosen,
    choose(value) {
      setChosen(value);
      setRange(PERIODS.find((option) => option.value === value).getRange());
    },
    changeDates(changes) {
      setChosen(null);
      setRange((current) => ({ ...current, ...changes }));
    },
  };
}
