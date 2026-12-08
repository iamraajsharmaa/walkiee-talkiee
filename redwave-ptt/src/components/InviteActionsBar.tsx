import React, { useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { buildRoomInviteUrl, buildWhatsAppInviteUrl } from '../lib/roomCode';
import type { WalkieRoom } from '../types';

interface InviteActionsBarProps {
  room: WalkieRoom;
  compact?: boolean;
}

export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.04 2C6.51 2 2 6.46 2 11.96c0 1.94.56 3.76 1.54 5.31L2.5 21.5l4.38-1.14a10.02 10.02 0 0 0 5.16 1.43h.01c5.52 0 10.01-4.46 10.01-9.96C22.06 6.46 17.56 2 12.04 2Zm5.84 14.12c-.25.7-1.44 1.33-2 1.41-.51.08-1.15.11-1.86-.12-.43-.14-.99-.32-1.71-.63-3.01-1.3-4.97-4.32-5.12-4.52-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.2 1.04-2.5.27-.3.59-.38.79-.38.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.32.39-.45.52-.15.15-.31.32-.13.62.17.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.65-.07.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.12.07.72-.18 1.42Z" />
  </svg>
);

export const InviteActionsBar: React.FC<InviteActionsBarProps> = ({ room, compact = false }) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const whatsappUrl = buildWhatsAppInviteUrl(room);
  const inviteUrl = buildRoomInviteUrl(room);

  const handleCopyInviteLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  return (
    <div className="relative flex flex-wrap items-center gap-2">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[42px] px-4 py-2 text-xs sm:text-sm'
        } rounded-xl bg-[#0A0A0A] border border-emerald-500/60 hover:border-emerald-400 hover:bg-emerald-500/15 text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap`}
      >
        <WhatsAppIcon className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>Share on WhatsApp</span>
      </a>

      <button
        type="button"
        onClick={(e) => void handleCopyInviteLink(e)}
        className={`${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[42px] px-4 py-2 text-xs sm:text-sm'
        } rounded-xl bg-[#0A0A0A] border border-[#E50914]/60 hover:border-[#E50914] hover:bg-[#E50914]/15 text-white font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap`}
      >
        {copiedLink ? (
          <>
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Copied!</span>
          </>
        ) : (
          <>
            <Link2 className="w-4 h-4 text-[#E50914] shrink-0" />
            <span>Copy Invite Link</span>
          </>
        )}
      </button>

      {copiedLink && (
        <span
          role="status"
          aria-live="polite"
          className="text-[11px] font-mono text-emerald-400 bg-[#0A0A0A] border border-emerald-500/40 px-2.5 py-1 rounded-lg"
        >
          Invite link copied!
        </span>
      )}
    </div>
  );
};
