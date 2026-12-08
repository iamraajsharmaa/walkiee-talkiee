import React, { useState } from 'react';
import { Radio, UserCheck } from 'lucide-react';
import { formatRoomCode } from '../lib/roomCode';
import type { WalkieRoom } from '../types';

interface CallsignInviteModalProps {
  open: boolean;
  room: WalkieRoom;
  initialCallsign: string;
  onSubmit: (callsign: string) => Promise<void>;
  onDismiss: () => void;
}

export const CallsignInviteModal: React.FC<CallsignInviteModalProps> = ({
  open,
  room,
  initialCallsign,
  onSubmit,
  onDismiss,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim().slice(0, 24);
    if (cleaned.length < 2) return;
    setSaving(true);
    try {
      await onSubmit(cleaned.toUpperCase());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-callsign-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#141414] border border-[#E50914] p-6 shadow-[0_0_40px_rgba(229,9,20,0.3)] space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E50914]/15 border border-[#E50914] flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5 text-[#E50914]" />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#E50914] font-semibold">
              Connected via Invite Link
            </p>
            <h2
              id="invite-callsign-title"
              className="mt-0.5 font-display text-2xl font-bold text-white tracking-tight"
            >
              {room.name}
            </h2>
            <p className="mt-1 text-xs text-neutral-400 font-mono">
              {room.type === 'private'
                ? `Room Code: ${formatRoomCode(room.code)} · ${room.frequency}`
                : `${room.frequency} · Public Channel`}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="invite-callsign-input"
              className="block text-xs font-semibold text-neutral-200 mb-1.5"
            >
              Enter your Name or Callsign to start talking
            </label>
            <input
              id="invite-callsign-input"
              type="text"
              required
              autoFocus
              minLength={2}
              maxLength={24}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={`e.g. RAAJ (or keep ${initialCallsign})`}
              className="w-full min-h-[46px] rounded-xl bg-[#0A0A0A] border border-white/15 px-4 text-sm font-mono uppercase text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E50914]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-white/15 bg-[#0A0A0A] text-xs font-semibold text-neutral-300 hover:text-white transition-colors"
            >
              Keep {initialCallsign}
            </button>
            <button
              type="submit"
              disabled={saving || nameInput.trim().length < 2}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <UserCheck className="w-4 h-4" />
              <span>{saving ? 'Joining...' : 'Enter Room Live'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
