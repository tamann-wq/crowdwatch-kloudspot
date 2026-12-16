import { cn } from '../../utils/cn';

const TONES = {
  neutral: 'bg-ink/[0.04] text-ink-2 ring-ink/10',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200',
  ok: 'bg-ok-soft text-ok ring-ok/20',
  warn: 'bg-warn-soft text-warn ring-warn/20',
  danger: 'bg-danger-soft text-danger ring-danger/20',
  info: 'bg-info-soft text-info ring-info/20',
  // For night (ink) surfaces
  night: 'bg-white/[0.08] text-white/85 ring-white/15',
  live: 'bg-live/10 text-live ring-live/30',
};

/** Small status pill. Colour is always paired with a text label (and optional icon). */
export default function Badge({ tone = 'neutral', icon: Icon, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[11.5px] font-medium whitespace-nowrap ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {children}
    </span>
  );
}
