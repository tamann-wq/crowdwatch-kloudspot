import { cn } from '../../utils/cn';
import { initialsOf } from '../../utils/initials';

// Muted, AA-legible pairs (text ≥ 4.5:1 on its background).
const PALETTE = [
  'bg-brand-50 text-brand-700',
  'bg-[#e6f6f3] text-[#00705f]',
  'bg-[#fdf0e7] text-[#a6460d]',
  'bg-[#eaf1fd] text-[#2453b8]',
  'bg-[#f4ecfb] text-[#7a3bb0]',
  'bg-[#eef2f0] text-[#3f5a4c]',
];

const hash = (s = '') => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Decorative initials avatar; colour is derived from the name so it is stable across renders. */
export default function Avatar({ name, size = 'md', className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        size === 'sm' ? 'size-7 text-[10.5px]' : 'size-8 text-[11px]',
        PALETTE[hash(name) % PALETTE.length],
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
