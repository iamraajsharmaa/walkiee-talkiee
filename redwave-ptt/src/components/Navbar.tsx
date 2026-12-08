import React from 'react';
import {
  Download,
  Info,
  Mail,
  Radio,
  Shield,
  User,
  Users,
} from 'lucide-react';
import type { NavSection } from '../types';

interface NavbarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  isInstalled: boolean;
  onInstallClick: () => void;
}

const NAV_LINKS: Array<{ id: NavSection; label: string }> = [
  { id: 'home', label: 'Radio' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
  { id: 'account', label: 'Account' },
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
      <header className="sticky top-0 z-40 w-full bg-[#0A0A0A]/85 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded"
          >
            <span className="text-[#E50914]">Walkiee</span>
            <span>Talkiee</span>
          </button>

          {/* Zone 2: Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded ${
                    isActive ? 'text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-[#E50914] rounded-full" />
                  )}
                </button>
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
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-white/15 bg-[#141414] hover:border-[#E50914] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors"
              >
                <Shield className="w-4 h-4 text-[#E50914] shrink-0" />
                <span>Admin</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Thumb-Friendly Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0A0A0A]/92 backdrop-blur-md border-t border-white/10 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-14">
          {[
            { id: 'home' as NavSection, label: 'Radio', Icon: Radio },
            { id: 'rooms' as NavSection, label: 'Rooms', Icon: Users },
            { id: 'about' as NavSection, label: 'About', Icon: Info },
            { id: 'contact' as NavSection, label: 'Contact', Icon: Mail },
            { id: 'account' as NavSection, label: 'Account', Icon: User },
          ].map(({ id, label, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`min-h-[44px] flex flex-col items-center justify-center transition-colors ${
                  active ? 'text-[#E50914]' : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
