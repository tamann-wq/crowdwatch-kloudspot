import { useEffect, useId, useRef, useState } from 'react';
import { ChevronsUpDown, LogOut, Mail } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { cn } from '../utils/cn';
import { initialsOf } from '../utils/initials';

export default function SidebarProfile() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  if (!user) return null;
  const initials = initialsOf(user.name);

  return (
    <div ref={rootRef} className="relative m-3">
      {open && (
        <div id={panelId} role="group" aria-label="Account" className="enter absolute right-0 bottom-full left-0 mb-2 overflow-hidden rounded-xl border border-line bg-surface shadow-(--shadow-pop)">
          <div className="flex items-center gap-3 border-b border-line px-3.5 py-3">
            <Avatar initials={initials} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink">{user.name}</p>
              <p className="flex items-center gap-1 truncate text-xs text-ink-3">
                <Mail className="size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{user.email}</span>
              </p>
            </div>
          </div>
          <div className="border-t border-line p-1.5">
            <button
              type="button"
              onClick={() => logout()}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-ink-2 transition-colors hover:bg-danger-soft hover:text-danger"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}

      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Account: ${user.name}`}
        className={cn(
          'flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-[background-color,border-color,box-shadow]',
          open
            ? 'border-line-strong bg-surface shadow-(--shadow-xs)'
            : 'border-line bg-surface hover:border-line-strong hover:shadow-(--shadow-xs)',
        )}
      >
        <span className="relative">
          <Avatar initials={initials} />
          <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-surface bg-ok" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] leading-tight font-semibold text-ink">{user.name}</span>
          <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-ink-3 capitalize">{user.role}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-ink-3" aria-hidden="true" />
      </button>
    </div>
  );
}

function Avatar({ initials, size = 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-semibold text-white',
        size === 'lg' ? 'size-10 text-[13px]' : 'size-9 text-xs',
      )}
    >
      {initials}
    </span>
  );
}
