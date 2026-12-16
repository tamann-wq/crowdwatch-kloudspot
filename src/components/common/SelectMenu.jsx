import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '../../utils/cn';

export default function SelectMenu({ label, value, options, onChange, disabled, placement = 'bottom', align = 'left', className, menuTitle }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (i) => `${baseId}-opt-${i}`;
  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];

  const openList = (index) => {
    setActive(index ?? Math.max(0, selectedIndex));
    setOpen(true);
  };
  const choose = (index) => {
    const opt = options[index];
    if (opt && opt.value !== value) onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  const jumpTo = (char) => {
    const i = options.findIndex((o) => String(o.label).toLowerCase().startsWith(char.toLowerCase()));
    if (i >= 0) (open ? setActive(i) : openList(i));
  };

  const onKeyDown = (e) => {
    const last = options.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openList();
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        openList(e.key === 'Home' ? 0 : last);
      } else if (e.key.length === 1 && /\S/.test(e.key)) jumpTo(e.key);
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        e.preventDefault();
        setActive(0);
        break;
      case 'End':
        e.preventDefault();
        setActive(last);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) jumpTo(e.key);
    }
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        data-value={value}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          'inline-flex h-7 items-center gap-1.5 rounded-md border bg-surface pr-1.5 pl-2.5 text-xs font-medium text-ink shadow-(--shadow-xs) transition-[border-color,box-shadow] disabled:opacity-55',
          open ? 'border-brand-500 ring-4 ring-brand-500/15' : 'border-line-strong hover:border-ink-3/40',
        )}
      >
        <span className="tabular">{selected?.label ?? value}</span>
        <ChevronsUpDown className="size-3.5 text-ink-3" aria-hidden="true" />
      </button>

      {open && (
        <div
          className={cn(
            'enter absolute z-50 w-52 overflow-hidden rounded-xl border border-line bg-surface shadow-(--shadow-pop)',
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {menuTitle && <p className="eyebrow border-b border-line px-3 py-2">{menuTitle}</p>}
          <ul id={listId} role="listbox" aria-label={label} tabIndex={-1} className="p-1">
            {options.map((opt, i) => {
              const isSelected = opt.value === value;
              return (
                <li
                  key={opt.value}
                  id={optionId(i)}
                  role="option"
                  aria-selected={isSelected}
                  data-value={opt.value}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(i)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors',
                    i === active ? 'bg-ink/[0.045]' : 'bg-transparent',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[13px] tabular', isSelected ? 'font-semibold text-ink' : 'font-medium text-ink-2')}>{opt.label}</span>
                    {opt.description && <span className="mt-0.5 block text-[11.5px] text-ink-3">{opt.description}</span>}
                  </span>
                  <Check className={cn('size-4 shrink-0 text-brand-600', isSelected ? 'opacity-100' : 'opacity-0')} aria-hidden="true" />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
