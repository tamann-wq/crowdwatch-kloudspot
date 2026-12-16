import { cn } from '../../utils/cn';

/**
 * Toggle group (aria-pressed buttons). Used for chart/table views and date presets.
 * `value` may match none of the options (e.g. a custom date range).
 */
export default function SegmentedControl({ options, value, onChange, label, disabled, size = 'sm', className }) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex rounded-lg bg-ink/[0.045] p-0.5', className)}>
      {options.map(({ id, label: optionLabel, icon: Icon }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 disabled:opacity-60 sm:flex-none',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
              active ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(11_13_18/0.08),0_0_0_1px_rgb(11_13_18/0.06)]' : 'text-ink-3 hover:text-ink',
            )}
          >
            {Icon && <Icon className="size-3.5" aria-hidden="true" />}
            {optionLabel}
          </button>
        );
      })}
    </div>
  );
}
