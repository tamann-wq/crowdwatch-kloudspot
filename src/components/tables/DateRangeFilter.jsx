import { useId, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import SegmentedControl from '../common/SegmentedControl';
import { isDateString } from '../../utils/time';
import { presetRange, RANGE_PRESETS } from '../../utils/dateRanges';
import { cn } from '../../utils/cn';

const PRESET_OPTIONS = RANGE_PRESETS.map((p) => ({ id: p.id, label: p.label }));

export default function DateRangeFilter({ value, today, timeZoneLabel, onChange, disabled }) {
  const id = useId();
  const [draft, setDraft] = useState({ from: value.from, to: value.to });
  const [prevValue, setPrevValue] = useState(value);

  if (prevValue !== value) {
    setPrevValue(value);
    setDraft({ from: value.from, to: value.to });
  }

  const invalid =
    !isDateString(draft.from) || !isDateString(draft.to)
      ? 'Enter both dates.'
      : draft.from > draft.to
        ? 'Start date must be on or before end date.'
        : draft.to > today
          ? 'End date can’t be in the future.'
          : null;

  const updateDraft = (field) => (e) => {
    const next = { ...draft, [field]: e.target.value };
    setDraft(next);
    if (isDateString(next.from) && isDateString(next.to) && next.from <= next.to && next.to <= today) {
      onChange({ preset: 'custom', ...next });
    }
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-4">
      <SegmentedControl
        label="Date range presets"
        options={PRESET_OPTIONS}
        value={value.preset}
        onChange={(presetId) => onChange(presetRange(presetId, today))}
        disabled={disabled}
        size="md"
        className="w-full sm:w-auto"
      />

      <div className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:flex-wrap">
        {['from', 'to'].map((field) => (
          <div key={field}>
            <label htmlFor={`${id}-${field}`} className="eyebrow mb-1 block">
              {field === 'from' ? 'From' : 'To'}
            </label>
            <input
              id={`${id}-${field}`}
              type="date"
              value={draft[field]}
              max={today}
              disabled={disabled}
              onChange={updateDraft(field)}
              aria-invalid={Boolean(invalid)}
              aria-describedby={`${id}-hint`}
              className="field-input h-9 w-full px-2.5 font-mono text-[12.5px] sm:w-[9.75rem]"
            />
          </div>
        ))}
        <p id={`${id}-hint`} className={cn('col-span-2 flex items-center gap-1.5 text-xs sm:pb-2', invalid ? 'text-danger' : 'text-ink-3')}>
          {!invalid && <CalendarDays className="size-3.5" aria-hidden="true" />}
          {invalid ?? `Dates in site time (${timeZoneLabel})`}
        </p>
      </div>
    </div>
  );
}
