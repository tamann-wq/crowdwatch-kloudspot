import { useId } from 'react';
import { cn } from '../../utils/cn';

/**
 * CrowdWatch mark: an "aperture" — an open ring around a focal point, i.e. watching a space.
 * tone: 'dark' text for light backgrounds (default), 'light' text for dark backgrounds.
 */
export default function Logo({ tone = 'dark', showText = true, className }) {
  const gradientId = useId();
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8b83f7" />
            <stop offset="1" stopColor="#5548e0" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill="#0b0d12" />
        <circle cx="16" cy="16" r="8.25" fill="none" stroke={`url(#${gradientId})`} strokeWidth="2.5" strokeDasharray="38 14" strokeLinecap="round" transform="rotate(-50 16 16)" />
        <circle cx="16" cy="16" r="3.25" fill="#ffffff" />
        <circle cx="24.5" cy="7.5" r="2.25" fill="#4ade80" stroke="#0b0d12" strokeWidth="1.5" />
      </svg>
      {showText && (
        <span className={cn('text-[16px] font-semibold tracking-[-0.02em]', tone === 'light' ? 'text-white' : 'text-ink')}>
          CrowdWatch
        </span>
      )}
    </span>
  );
}
