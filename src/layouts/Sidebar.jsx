import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import Logo from '../components/common/Logo';
import { cn } from '../utils/cn';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { NAV_ITEMS } from './navigation';
import SidebarProfile from './SidebarProfile';

export default function Sidebar({ open, onClose }) {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const asDrawer = !isDesktop;
  const closeRef = useRef(null);

  useEffect(() => {
    if (!asDrawer || !open) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [asDrawer, open, onClose]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-30 bg-night/40 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />
      <aside
        id="app-sidebar"
        aria-label="Primary"
        inert={asDrawer && !open}
        role={asDrawer && open ? 'dialog' : undefined}
        aria-modal={asDrawer && open ? true : undefined}
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-line bg-surface-2 transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)]',
          'lg:translate-x-0',
          open ? 'translate-x-0 shadow-(--shadow-pop) lg:shadow-none' : '-translate-x-full',
        )}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <Logo />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-md p-1.5 text-ink-3 transition-colors hover:bg-ink/5 hover:text-ink lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 pt-5">
          <p className="eyebrow px-2.5 pb-2">Monitor</p>
          <ul className="space-y-0.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      'group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors',
                      isActive
                        ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(11_13_18/0.06),0_0_0_1px_rgb(11_13_18/0.06)]'
                        : 'text-ink-2 hover:bg-ink/[0.045] hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={cn('size-[17px] transition-colors', isActive ? 'text-brand-600' : 'text-ink-3 group-hover:text-ink-2')}
                        aria-hidden="true"
                      />
                      {label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-line/70">
          <SidebarProfile />
        </div>
      </aside>
    </>
  );
}
