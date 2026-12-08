import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  HardDrive,
  LogOut,
  RefreshCw,
  Shield,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { InviteActionsBar } from '../components/InviteActionsBar';
import {
  deleteFriendContact,
  getSavedFriends,
  saveFriendContact,
} from '../lib/offlineDb';
import type {
  FriendContact,
  OnlineOperator,
  OperatorProfile,
  QueuedVoiceClip,
  RoomPeer,
  WalkieRoom,
} from '../types';

interface FriendsPageProps {
  profile: OperatorProfile;
  onSaveProfile: (next: OperatorProfile) => Promise<void>;
  rooms: WalkieRoom[];
  currentRoom: WalkieRoom;
  roomPeers: RoomPeer[];
  onlineOperators: OnlineOperator[];
  myClientId: string;
  queuedClips: QueuedVoiceClip[];
  onFlushQueue: () => Promise<void>;
  firebaseUser: User | null;
  anonymousDisabled: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenAdmin: () => void;
}

export const FriendsPage: React.FC<FriendsPageProps> = ({
  profile,
  onSaveProfile,
  rooms,
  currentRoom,
  roomPeers,
  onlineOperators,
  myClientId,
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

  const [savedFriends, setSavedFriends] = useState<FriendContact[]>([]);
  const [friendCallsignInput, setFriendCallsignInput] = useState('');

  useEffect(() => {
    setCallsign(profile.callsign);
    setDisplayName(profile.displayName);
    setPreferredChannel(profile.preferredChannel);
  }, [profile]);

  useEffect(() => {
    let mounted = true;
    void getSavedFriends().then((list) => {
      if (mounted) setSavedFriends(list);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const roomPeerIds = useMemo(() => new Set(roomPeers.map((p) => p.id)), [roomPeers]);

  const combinedFriends = useMemo(() => {
    const map = new Map<
      string,
      { key: string; callsign: string; isOnline: boolean; inRoom: boolean; savedId?: string }
    >();

    for (const p of roomPeers) {
      if (p.id === myClientId) continue;
      const upper = p.callsign.trim().toUpperCase();
      map.set(upper, { key: upper, callsign: upper, isOnline: true, inRoom: true });
    }

    for (const op of onlineOperators) {
      if (op.id === myClientId) continue;
      const upper = op.callsign.trim().toUpperCase();
      if (map.has(upper)) continue;
      map.set(upper, {
        key: upper,
        callsign: upper,
        isOnline: true,
        inRoom: roomPeerIds.has(op.id),
      });
    }

    for (const f of savedFriends) {
      const upper = f.callsign.trim().toUpperCase();
      const existing = map.get(upper);
      if (existing) {
        existing.savedId = f.id;
      } else {
        map.set(upper, {
          key: upper,
          callsign: upper,
          isOnline: false,
          inRoom: false,
          savedId: f.id,
        });
      }
    }

    return Array.from(map.values());
  }, [roomPeers, roomPeerIds, onlineOperators, savedFriends, myClientId]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({
      callsign: callsign.trim().slice(0, 32) || 'OPERATOR',
      displayName: displayName.trim().slice(0, 64) || 'Operator',
      preferredChannel,
      hasCustomCallsign: true,
      updatedAt: Date.now(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendCallsignInput.trim().toUpperCase().slice(0, 24);
    if (cleaned.length < 2) return;
    await saveFriendContact({
      id: `friend-${cleaned}`,
      callsign: cleaned,
      name: cleaned,
      addedAt: Date.now(),
    });
    setSavedFriends(await getSavedFriends());
    setFriendCallsignInput('');
  };

  const handleRemoveFriend = async (id: string) => {
    await deleteFriendContact(id);
    setSavedFriends(await getSavedFriends());
  };

  return (
    <section className="py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Friends, Contacts &amp; Callsign
          </h1>
          <p className="mt-2 text-sm sm:text-base text-neutral-400 max-w-2xl">
            Customize your radio callsign, manage your squad contacts, and share 1-click WhatsApp invite links to bring friends straight into your room.
          </p>
        </div>

        {/* Friends & 1-Click WhatsApp Invite Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-[#141414] border border-[#E50914]/40 p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <Users className="w-6 h-6 text-[#E50914] shrink-0" />
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Squad Contacts &amp; WhatsApp Invite
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400">
                  Active Room: <span className="text-white font-semibold">{currentRoom.name}</span>
                </p>
              </div>
            </div>
            <InviteActionsBar room={currentRoom} compact />
          </div>

          <form onSubmit={handleAddFriend} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={friendCallsignInput}
              onChange={(e) => setFriendCallsignInput(e.target.value.toUpperCase())}
              placeholder="Add friend by Callsign (e.g. RAAJ)"
              maxLength={24}
              className="flex-1 min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/12 px-4 text-sm font-mono uppercase text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E50914]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Save Friend</span>
            </button>
          </form>

          {combinedFriends.length === 0 ? (
            <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-5 text-sm text-neutral-400">
              No saved friends yet. Add a friend&apos;s callsign above or tap <strong className="text-white">Share on WhatsApp</strong> so they auto-join your room.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {combinedFriends.map((friend) => (
                <div
                  key={friend.key}
                  className="rounded-2xl bg-[#0A0A0A] border border-white/12 p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#141414] border border-white/15 flex items-center justify-center text-xs font-bold font-mono text-white shrink-0">
                      {friend.callsign.slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold font-mono text-white truncate">
                        {friend.callsign}
                      </p>
                      <p className="text-xs text-neutral-400 flex items-center gap-1.5">
                        {friend.isOnline && (
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        )}
                        <span>
                          {friend.inRoom ? 'In Your Room' : friend.isOnline ? 'Online' : 'Saved Offline'}
                        </span>
                      </p>
                    </div>
                  </div>
                  {friend.savedId && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveFriend(friend.savedId!)}
                      aria-label={`Remove ${friend.callsign}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-neutral-500 hover:text-[#E50914] transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* Operator Callsign & Cloud Account Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleProfileSubmit}
            className="lg:col-span-7 rounded-2xl bg-[#141414] border border-white/10 p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Your Callsign &amp; Profile
                </h2>
                <p className="mt-1 text-sm text-neutral-400">
                  Saved locally in IndexedDB for offline access and synced when online.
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
                  Callsign saved!
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold transition-colors"
              >
                Save Callsign
              </button>
            </div>
          </form>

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
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#0A0A0A] hover:border-[#E50914] text-white text-sm font-semibold flex items-center gap-2 transition-colors"
                >
                  <Shield className="w-4 h-4 text-[#E50914]" />
                  <span>Admin Stats</span>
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
        </div>
      </div>
    </section>
  );
};
