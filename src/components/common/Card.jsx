import { cn } from '../../utils/cn';

/** Surface container with an optional header row (title, subtitle, actions). */
export default function Card({ title, subtitle, actions, className, bodyClassName, children, as: Tag = 'section' }) {
  const hasHeader = title || actions;
  return (
    <Tag className={cn('card', className)}>
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
    </Tag>
  );
}
