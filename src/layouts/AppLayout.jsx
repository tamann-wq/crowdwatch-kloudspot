import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import ConnectionStatus from '../components/common/ConnectionStatus';
import SiteSelector from '../components/common/SiteSelector';
import UserMenu from '../components/common/UserMenu';
import { SiteProvider } from '../context/SiteContext';
import { SocketProvider } from '../context/SocketContext';
import Sidebar from './Sidebar';
import { NAV_ITEMS } from './navigation';

export default function AppLayout() {
  return (
    <SiteProvider>
      <SocketProvider>
        <Shell />
      </SocketProvider>
    </SiteProvider>
  );
}

function Shell() {
  const [navOpen, setNavOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const closeNav = useCallback(() => {
    setNavOpen(false);
    menuButtonRef.current?.focus();
  }, []);
  const { pathname } = useLocation();
  const section = NAV_ITEMS.find((item) => pathname.startsWith(item.to))?.label ?? '';

  useEffect(() => {
    document.title = section ? `${section} · CrowdWatch` : 'CrowdWatch';
  }, [section]);

  return (
    <div className="min-h-dvh">
      <Sidebar open={navOpen} onClose={closeNav} />

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-canvas/80 px-3 backdrop-blur-md backdrop-saturate-150 sm:gap-3 sm:px-6">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setNavOpen(true)}
            aria-label="Open navigation"
            aria-controls="app-sidebar"
            aria-expanded={navOpen}
            className="rounded-md p-2 text-ink-2 transition-colors hover:bg-ink/5 lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          {/* Breadcrumb: site context / current section */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
            <SiteSelector />
            {section && (
              <>
                <span className="hidden text-line-strong select-none md:inline" aria-hidden="true">
                  /
                </span>
                <span className="hidden text-[13px] font-medium text-ink-2 md:inline">{section}</span>
              </>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <ConnectionStatus compact />
            <span className="hidden h-5 w-px bg-line-strong sm:block" aria-hidden="true" />
            <UserMenu />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
