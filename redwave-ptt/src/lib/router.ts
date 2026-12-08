import { useCallback, useEffect, useState } from 'react';
import type { NavSection } from '../types';

export const ROUTE_PATH_MAP: Record<NavSection, string> = {
  home: '/',
  rooms: '/rooms',
  walkie: '/walkie',
  friends: '/friends',
  about: '/about',
  admin: '/admin',
};

export function resolveRouteFromPathname(pathname: string): NavSection {
  const clean = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  switch (clean) {
    case '/rooms':
      return 'rooms';
    case '/walkie':
      return 'walkie';
    case '/friends':
      return 'friends';
    case '/about':
      return 'about';
    case '/admin':
      return 'admin';
    default:
      return 'home';
  }
}

export function useAppRouter() {
  const [activeRoute, setActiveRoute] = useState<NavSection>(() =>
    typeof window === 'undefined' ? 'home' : resolveRouteFromPathname(window.location.pathname),
  );

  useEffect(() => {
    const handlePopState = () => {
      setActiveRoute(resolveRouteFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigate = useCallback((route: NavSection, options?: { replace?: boolean; search?: string }) => {
    const targetPath = ROUTE_PATH_MAP[route];
    const nextUrl = options?.search ? `${targetPath}${options.search}` : targetPath;
    if (typeof window !== 'undefined') {
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== nextUrl) {
        if (options?.replace) {
          window.history.replaceState({}, '', nextUrl);
        } else {
          window.history.pushState({}, '', nextUrl);
        }
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
    setActiveRoute(route);
  }, []);

  return { activeRoute, navigate };
}
