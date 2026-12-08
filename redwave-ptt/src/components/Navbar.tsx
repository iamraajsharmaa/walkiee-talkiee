import React from 'react';
import {
  Download,
  Home,
  Info,
  Mic,
  Radio,
  Shield,
  Users,
} from 'lucide-react';
import { ROUTE_PATH_MAP } from '../lib/router';
import type { NavSection } from '../types';

interface NavbarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  isInstalled: boolean;
  onInstallClick: () => void;
}

const NAV_LINKS: Array<{ id: NavSection; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'walkie', label: 'Walkie' },
  { id: 'friends', label: 'Friends' },
  { id: 'about', label: 'About' },
  { id: 'admin', label: 'Admin' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  isInstalled,
  onInstallClick,
}) => {
  return (
    <>
      {/* Desktop & Mobile Sticky Glassmorphic Header */}
      <header className="sticky top-0 z-40 w-full bg-[#0A0A0A]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href={ROUTE_PATH_MAP.home}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home');
            }}
            className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded"
          >
            <span className="text-[#E50914]">Walkiee</span>
            <span>Talkiee</span>
          </a>

          {/* Zone 2: Desktop Route Links */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={ROUTE_PATH_MAP[item.id]}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded ${
                    isActive ? 'text-white font-semibold' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-[#E50914] rounded-full shadow-[0_0_8px_#E50914]" />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {!isInstalled ? (
              <button
                type="button"
                onClick={onInstallClick}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors shadow-[0_0_20px_rgba(229,9,20,0.3)]"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Install App</span>
              </button>
            ) : (
              <a
                href={ROUTE_PATH_MAP.walkie}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('walkie');
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E50914]/60 bg-[#141414] hover:bg-[#E50914] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors"
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>Live Radio</span>
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Thumb-Friendly Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0A0A0A]/95 backdrop-blur-md border-t border-white/10 pb-safe"
      >
        <div className="grid grid-cols-6 items-center h-14">
          {[
            { id: 'home' as NavSection, label: 'Home', Icon: Home },
            { id: 'rooms' as NavSection, label: 'Rooms', Icon: Radio },
            { id: 'walkie' as NavSection, label: 'Walkie', Icon: Mic },
            { id: 'friends' as NavSection, label: 'Friends', Icon: Users },
            { id: 'about' as NavSection, label: 'About', Icon: Info },
            { id: 'admin' as NavSection, label: 'Admin', Icon: Shield },
          ].map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <a
                key={id}
                href={ROUTE_PATH_MAP[id]}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[48px] flex flex-col items-center justify-center transition-colors ${
                  active ? 'text-[#E50914]' : 'text-neutral-400 hover:text-white'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-2 right-2 h-0.5 bg-[#E50914] rounded-full" />
                )}
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
                  {label}
                </span>
              </a>
            );
          })}
        </div>
      </nav>
    </>
  );
};
