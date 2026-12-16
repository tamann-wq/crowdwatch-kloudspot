import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronsUpDown, MapPin, Users } from 'lucide-react';
import { useSites } from '../../hooks/useSites';
import { useLiveOccupancy } from '../../hooks/useLive';
import { useNow } from '../../hooks/useNow';
import { formatNumber } from '../../utils/format';
import { formatHour, formatUtcOffset } from '../../utils/time';
import { cn } from '../../utils/cn';
import Skeleton from './Skeleton';


export default function SiteSelector() {
  const { sites, selectedSite, selectSite, isLoading, error } = useSites();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const typeahead = useRef({ text: '', timer: null });
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (i) => `${baseId}-opt-${i}`;
  const selectedIndex = sites.findIndex((s) => s.siteId === selectedSite?.siteId);

  const openList = useCallback(
    (index) => {
      setActive(index ?? Math.max(0, selectedIndex));
      setOpen(true);
    },
    [selectedIndex],
  );
  const close = useCallback(() => setOpen(false), []);
  const choose = (index) => {
    const site = sites[index];
    if (site && site.siteId !== selectedSite?.siteId) selectSite(site.siteId);
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) listRef.current?.querySelector(`#${CSS.escape(`${baseId}-opt-${active}`)}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, baseId]);

  useEffect(() => () => clearTimeout(typeahead.current.timer), []);

  const jumpTo = (char) => {
    const t = typeahead.current;
    clearTimeout(t.timer);
    t.text += char.toLowerCase();
    t.timer = setTimeout(() => (t.text = ''), 600);
    const start = open ? active + (t.text.length === 1 ? 1 : 0) : 0;
    const order = [...sites.keys()].map((k) => (k + start) % sites.length);
    const hit = order.find((i) => sites[i].name.toLowerCase().startsWith(t.text));
    if (hit !== undefined) open ? setActive(hit) : openList(hit);
  };

  const onKeyDown = (e) => {
    const last = sites.length - 1;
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
        close();
        break;
      case 'Tab':
        close();
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) jumpTo(e.key);
    }
  };

  if (isLoading) return <Skeleton className="h-9 w-44 rounded-lg sm:w-72" />;
  if (error || !sites.length) return null; // page body shows the error / empty state

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label="Select site"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        data-value={selectedSite?.siteId ?? ''}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          'group flex h-9 w-full max-w-[18rem] items-center gap-2 rounded-lg border bg-surface pr-2.5 pl-1.5 text-left shadow-(--shadow-xs) transition-[border-color,box-shadow] sm:w-72',
          open ? 'border-brand-500 ring-4 ring-brand-500/15' : 'border-line hover:border-line-strong',
        )}
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
          <MapPin className="size-3.5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{selectedSite?.name}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-ink-3 transition-colors group-hover:text-ink-2" aria-hidden="true" />
      </button>

      {open && <SiteList sites={sites} selectedId={selectedSite?.siteId} active={active} setActive={setActive} choose={choose} listRef={listRef} listId={listId} optionId={optionId} />}
    </div>
  );
}


function SiteList({ sites, selectedId, active, setActive, choose, listRef, listId, optionId }) {
  const now = useNow(30_000);
  return (
    <div className="enter fixed inset-x-3 top-[3.75rem] z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-(--shadow-pop) sm:absolute sm:inset-x-auto sm:top-full sm:left-0 sm:mt-2 sm:w-[26rem]">
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
        <p className="eyebrow">Sites</p>
        <p className="text-[11.5px] text-ink-3">
          {sites.length} {sites.length === 1 ? 'site' : 'sites'} · live headcount
        </p>
      </div>
      <ul ref={listRef} id={listId} role="listbox" aria-label="Sites" tabIndex={-1} className="max-h-[min(22rem,60vh)] overflow-y-auto p-1.5">
        {sites.map((site, i) => (
          <SiteOption
            key={site.siteId}
            id={optionId(i)}
            site={site}
            now={now}
            selected={site.siteId === selectedId}
            active={i === active}
            onHover={() => setActive(i)}
            onChoose={() => choose(i)}
          />
        ))}
      </ul>
    </div>
  );
}

function SiteOption({ id, site, now, selected, active, onHover, onChoose }) {
  const live = useLiveOccupancy(site.siteId);
  const place = [site.city, site.country].filter(Boolean).join(', ');
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      data-value={site.siteId}
      data-name={site.name}
      onMouseEnter={onHover}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onChoose}
      className={cn('flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors', active ? 'bg-ink/[0.045]' : 'bg-transparent')}
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold ring-1 ring-inset',
          selected ? 'bg-brand-600 text-white ring-brand-700' : 'bg-surface-2 text-ink-2 ring-line',
        )}
        aria-hidden="true"
      >
        {(site.city || site.name).slice(0, 3).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-ink">{site.name}</span>
        <span className="mt-0.5 block truncate text-xs text-ink-3">
          {place && `${place} · `}
          <span className="font-mono">
            {formatHour(now, site.timezone)} {formatUtcOffset(now, site.timezone)}
          </span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        {live ? (
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink tabular" title="People on site now (live)">
            <span className="relative flex size-1.5" aria-hidden="true">
              <span className="absolute inset-0 animate-live rounded-full bg-ok text-ok" />
              <span className="relative size-1.5 rounded-full bg-ok" />
            </span>
            {formatNumber(live.siteOccupancy)}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-xs text-ink-3" title="Waiting for the first live update for this site">
            <Users className="size-3.5" aria-hidden="true" />—
          </span>
        )}
        <span className="mt-0.5 text-[10.5px] text-ink-3">{(site.zones ?? []).length} zones</span>
      </span>
      <Check className={cn('size-4 shrink-0 text-brand-600', selected ? 'opacity-100' : 'opacity-0')} aria-hidden="true" />
    </li>
  );
}

const Kbd = ({ children }) => (
  <kbd className="mr-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded border border-line-strong bg-surface px-1 font-mono text-[10px] text-ink-2">
    {children}
  </kbd>
);
