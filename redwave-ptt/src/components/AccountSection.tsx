import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, HardDrive, LogOut, RefreshCw, Shield, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { OperatorProfile, QueuedVoiceClip, WalkieRoom } from '../types';

interface AccountSectionProps {
  profile: OperatorProfile;
  onSaveProfile: (next: OperatorProfile) => Promise<void>;
  rooms: WalkieRoom[];
  queuedClips: QueuedVoiceClip[];
  onFlushQueue: () => Promise<void>;
  firebaseUser: User | null;
  anonymousDisabled: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenAdmin: () => void;
}

export const AccountSection: React.FC<AccountSectionProps> = ({
  profile,
  onSaveProfile,
  rooms,
  queuedClips,
  onFlushQueue,
  firebaseUser,
  anonymousDisabled,
  onGoogleSignIn,
  onSignOut,
  onOpenAdmin,
}) => {
  const [callsign, setCallsign] = useState(profile.callsign);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [preferredChannel, setPreferredChannel] = useState(profile.preferredChannel);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setCallsign(profile.callsign);
    setDisplayName(profile.displayName);
    setPreferredChannel(profile.preferredChannel);
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({
      callsign: callsign.trim().slice(0, 32) || 'OPERATOR',
      displayName: displayName.trim().slice(0, 64) || 'Operator',
      preferredChannel,
      updatedAt: Date.now(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <section id="account" className="py-12 md:py-16 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8"
        >
          {/* Operator Callsign & Profile Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-2xl bg-[#141414] border border-white/10 p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl font-bold text-white tracking-tight">
                  Operator Profile
                </h2>
                <p className="mt-1 text-sm text-neutral-400">
                  Saved locally in IndexedDB for offline access and synced to your account when online.
                </p>
              </div>
              <UserIcon className="w-6 h-6 text-[#E50914] shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="acc-callsign" className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Radio Callsign
                </label>
                <input
                  id="acc-callsign"
                  type="text"
                  required
                  maxLength={32}
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-4 text-sm font-mono uppercase text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
              <div>
                <label htmlFor="acc-name" className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Display Name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  required
                  maxLength={64}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-4 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="acc-channel" className="block text-xs font-medium text-neutral-300 mb-1.5">
                Default Boot Channel
              </label>
              <select
                id="acc-channel"
                value={preferredChannel}
                onChange={(e) => setPreferredChannel(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-4 text-sm text-white focus:outline-none focus:border-[#E50914]"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.frequency})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2">
              {saved ? (
                <span className="text-sm text-white flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#E50914]" />
                  Callsign saved
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold transition-colors"
              >
                Save Profile
              </button>
            </div>
          </form>

          {/* Identity & Offline Storage Status */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-[#141414] border border-white/10 p-5 sm:p-6 space-y-4">
              <h3 className="font-display text-2xl font-bold text-white">Cloud Sync &amp; Identity</h3>
              <p className="text-sm text-neutral-400">
                {firebaseUser
                  ? firebaseUser.isAnonymous
                    ? `Active Anonymous Session (${firebaseUser.uid.slice(0, 8)})`
                    : `Signed in as ${firebaseUser.email || firebaseUser.displayName}`
                  : anonymousDisabled
                  ? 'Sign in with Google to sync profiles and rooms across devices.'
                  : 'Initializing session...'}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                {(!firebaseUser || firebaseUser.isAnonymous) ? (
                  <button
                    type="button"
                    onClick={() => void onGoogleSignIn()}
                    className="btn-magnetic-red min-h-[44px] px-5 py-2.5 rounded-xl border border-white/15 bg-[#0A0A0A] text-white text-sm font-semibold transition-colors"
                  >
                    Sign in with Google
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#0A0A0A] hover:border-[#E50914] text-white text-sm font-semibold flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="md:hidden min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#0A0A0A] text-white text-sm font-semibold flex items-center gap-2"
                >
                  <Shield className="w-4 h-4 text-[#E50914]" />
                  <span>Admin Panel</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#141414] border border-white/10 p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold text-white">Offline Cache</h3>
                <HardDrive className="w-5 h-5 text-[#E50914]" />
              </div>
              <div className="text-sm text-neutral-300 space-y-1 tabular-nums">
                <p>Cached Channels: {rooms.length}</p>
                <p>Queued Offline Voice Clips: {queuedClips.length}</p>
              </div>
              {queuedClips.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onFlushQueue()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0A0A0A] border border-[#E50914]/60 text-white text-xs font-semibold flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Dispatch Queued Clips Now</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
