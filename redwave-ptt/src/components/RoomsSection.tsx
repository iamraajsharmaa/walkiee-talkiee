import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  BarChart2,
  Check,
  Copy,
  KeyRound,
  Lock,
  Plus,
  Radio,
  Users,
} from 'lucide-react';
import { formatRoomCode, normalizeRoomCode } from '../lib/roomCode';
import { InviteActionsBar } from './InviteActionsBar';
import type { RoomPeer, WalkieRoom } from '../types';

interface RoomsSectionProps {
  rooms: WalkieRoom[];
  currentRoom: WalkieRoom;
  roomPeers: RoomPeer[];
  myCallsign: string;
  myClientId: string;
  initialJoinCode?: string;
  onSelectRoom: (room: WalkieRoom, options?: { scroll?: boolean }) => void;
  onCreateRoom: (input: {
    name: string;
    type: 'public' | 'private';
    frequency: string;
    description: string;
  }) => Promise<WalkieRoom | null>;
  onJoinByCode: (code: string) => Promise<{ room?: WalkieRoom; error?: string }>;
  onCreatePoll: (input: { question: string; optionA: string; optionB: string; durationMs?: number }) => Promise<void>;
}

export const RoomsSection: React.FC<RoomsSectionProps> = ({
  rooms,
  currentRoom,
  roomPeers,
  myCallsign,
  myClientId,
  initialJoinCode,
  onSelectRoom,
  onCreateRoom,
  onJoinByCode,
  onCreatePoll,
}) => {
  const [filter, setFilter] = useState<'all' | 'public' | 'private'>('all');

  // Create Private Room Card State
  const [privateRoomName, setPrivateRoomName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdRoom, setCreatedRoom] = useState<WalkieRoom | null>(null);

  // Join Room by Code Card State
  const [joinCode, setJoinCode] = useState(() => initialJoinCode || '');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode);
    }
  }, [initialJoinCode]);

  // Poll Drawer State
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionA, setPollOptionA] = useState('');
  const [pollOptionB, setPollOptionB] = useState('');
  const [creatingPoll, setCreatingPoll] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activePrivateRoom =
    currentRoom.type === 'private'
      ? currentRoom
      : createdRoom && createdRoom.type === 'private'
      ? createdRoom
      : null;

  const filteredRooms = rooms.filter((r) => {
    if (filter === 'all') return true;
    return r.type === filter;
  });

  // Deduped participants inside the active room
  const otherPeers = roomPeers.filter((p) => p.id !== myClientId);
  const totalParticipants = 1 + otherPeers.length;

  const handleCreatePrivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    const created = await onCreateRoom({
      name: privateRoomName.trim(),
      type: 'private',
      frequency: '147.420 MHz',
      description: 'Encrypted private squad walkie-talkie room.',
    });
    setCreating(false);
    if (created) {
      setPrivateRoomName('');
      setCreatedRoom(created);
      // Automatically place the creator inside the new room without scrolling away from the Room Code badge
      onSelectRoom(created, { scroll: false });
    } else {
      setCreateError('Could not create private room. Please try again.');
    }
  };

  const handleJoinCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const cleaned = normalizeRoomCode(joinCode);
    if (cleaned.length < 4) {
      setJoinError('Enter a valid 6-character room code (e.g. RAAJ-84).');
      return;
    }
    setJoining(true);
    const result = await onJoinByCode(cleaned);
    setJoining(false);
    if (result.error) {
      setJoinError(result.error);
    } else if (result.room) {
      setJoinCode('');
      setCreatedRoom(result.room);
      onSelectRoom(result.room, { scroll: true });
    }
  };

  const handlePollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pollQuestion.trim() || !pollOptionA.trim() || !pollOptionB.trim()) return;
    setCreatingPoll(true);
    try {
      await onCreatePoll({
        question: pollQuestion.trim(),
        optionA: pollOptionA.trim(),
        optionB: pollOptionB.trim(),
        durationMs: 45_000,
      });
      setPollQuestion('');
      setPollOptionA('');
      setPollOptionB('');
      setShowPollForm(false);
      onSelectRoom(currentRoom, { scroll: true });
    } finally {
      setCreatingPoll(false);
    }
  };

  const copyCode = async (room: WalkieRoom, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await navigator.clipboard.writeText(formatRoomCode(room.code));
      setCopiedId(room.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <section id="rooms" className="py-8 md:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header & Actions */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"
        >
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Create, Join &amp; Live Squad Rooms
            </h2>
            <p className="mt-2 text-sm sm:text-base text-neutral-400 max-w-2xl">
              Launch an encrypted 6-character private room, share the code on WhatsApp, or jump straight into ready-to-talk public channels with friends on any phone.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Segmented Filter */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141414] border border-white/10">
              {(['all', 'public', 'private'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                    filter === tab
                      ? 'bg-[#E50914] text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowPollForm((prev) => !prev)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#141414] hover:border-[#E50914] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <BarChart2 className="w-4 h-4 text-[#E50914]" />
              <span>Create Poll</span>
            </button>
          </div>
        </motion.div>

        {/* Two Clear Cards: Create Private Room & Join Room by Code */}
        <div className="mt-7 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card 1: Create Private Room */}
          <div className="rounded-3xl bg-[#141414] border border-[#E50914]/45 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[0_0_32px_rgba(229,9,20,0.12)]">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                    <Lock className="w-5 h-5 text-[#E50914]" />
                    <span>Create Private Room</span>
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-neutral-400">
                    Generates a unique 6-character code and tunes you in immediately.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreatePrivateSubmit} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  maxLength={60}
                  value={privateRoomName}
                  onChange={(e) => setPrivateRoomName(e.target.value)}
                  placeholder="Room Name (optional, e.g. Chai Squad)"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#0A0A0A] border border-white/12 px-4 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E50914]"
                />
                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60 shadow-[0_0_20px_rgba(229,9,20,0.3)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{creating ? 'Creating...' : 'Create Room'}</span>
                </button>
              </form>
              {createError && <p className="text-xs text-[#E50914]">{createError}</p>}
            </div>

            {/* Active / Created Private Room Code Badge + Copy & WhatsApp Share */}
            {activePrivateRoom ? (
              <div className="rounded-2xl bg-[#0A0A0A] border border-[#E50914] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                      Active Private Room · {activePrivateRoom.name}
                    </p>
                    <div className="mt-1.5 inline-flex items-center gap-2 rounded-xl bg-[#E50914] px-3.5 py-1.5 text-lg sm:text-xl font-mono font-bold tracking-widest text-white shadow-[0_0_20px_rgba(229,9,20,0.45)]">
                      {formatRoomCode(activePrivateRoom.code)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRoom(activePrivateRoom, { scroll: true })}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#141414] border border-white/15 hover:border-[#E50914] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                  >
                    <span>Open Walkie-Talkie</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#E50914]" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => void copyCode(activePrivateRoom, e)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#141414] border border-white/15 hover:border-[#E50914] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
                  >
                    {copiedId === activePrivateRoom.id ? (
                      <>
                        <Check className="w-4 h-4 text-[#E50914]" />
                        <span>Code Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-neutral-300" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>

                  <InviteActionsBar room={activePrivateRoom} compact />
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-4 text-xs text-neutral-400">
                Your 6-character crimson Room Code badge, Copy button, and WhatsApp invite link appear right here when you create a room.
              </div>
            )}
          </div>

          {/* Card 2: Join Room by Code */}
          <div className="rounded-3xl bg-[#141414] border border-white/12 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#E50914]" />
                  <span>Join Room by Code</span>
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-neutral-400">
                  Enter your friend&apos;s 6-character code or open their WhatsApp invite link to connect instantly.
                </p>
              </div>

              <form onSubmit={handleJoinCodeSubmit} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. RAAJ-84)"
                  maxLength={12}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#0A0A0A] border border-white/12 px-4 text-sm font-mono uppercase tracking-wider text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E50914]"
                />
                <button
                  type="submit"
                  disabled={joining}
                  className="btn-magnetic-red min-h-[46px] px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  {joining ? 'Joining...' : 'Join Now'}
                </button>
              </form>
              {joinError && <p className="text-xs text-[#E50914]">{joinError}</p>}
            </div>

            {/* Live Connected Participants Inside Active Room */}
            <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#E50914]" />
                  <span>Connected in {currentRoom.name}</span>
                </span>
                <span className="font-mono text-neutral-400 tabular-nums">
                  {totalParticipants} {totalParticipants === 1 ? 'online' : 'online'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-2 rounded-lg bg-[#141414] border border-white/15 px-2.5 py-1.5 text-xs font-mono text-white">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{myCallsign} (You)</span>
                </span>
                {otherPeers.map((peer) => (
                  <span
                    key={peer.id}
                    className={`inline-flex items-center gap-2 rounded-lg bg-[#141414] border px-2.5 py-1.5 text-xs font-mono text-white ${
                      peer.isTalking ? 'border-[#E50914]' : 'border-white/12'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{peer.callsign}</span>
                  </span>
                ))}
                {otherPeers.length === 0 && (
                  <span className="text-xs text-neutral-500 self-center">
                    Waiting for a friend to join this frequency...
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Live Squad A/B Poll Drawer */}
        {showPollForm && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handlePollSubmit}
            className="mt-6 rounded-2xl bg-[#141414] border border-[#E50914]/50 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">Broadcast Live A/B LCD Poll</h3>
              <button
                type="button"
                onClick={() => setShowPollForm(false)}
                className="text-xs text-neutral-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Question
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Momos or Burger?"
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Option A
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={pollOptionA}
                  onChange={(e) => setPollOptionA(e.target.value)}
                  placeholder="Momos"
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Option B
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={pollOptionB}
                  onChange={(e) => setPollOptionB(e.target.value)}
                  placeholder="Burger"
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingPoll}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {creatingPoll ? 'Broadcasting...' : 'Push Poll to Room LCD'}
              </button>
            </div>
          </motion.form>
        )}

        {/* Public Channels & Saved Rooms Grid */}
        <div className="mt-8">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-4">
            Ready-to-Join Public Channels &amp; Active Rooms
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRooms.map((room, index) => {
              const isSelected = room.id === currentRoom.id;
              return (
                <motion.div
                  key={room.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.25) }}
                  onClick={() => onSelectRoom(room, { scroll: true })}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectRoom(room, { scroll: true });
                    }
                  }}
                  className={`group cursor-pointer rounded-2xl p-5 bg-[#141414] border transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(229,9,20,0.16)] flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'border-[#E50914] shadow-[0_0_24px_rgba(229,9,20,0.2)]'
                      : 'border-white/10 hover:border-[#E50914]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="font-display text-2xl font-bold text-white tracking-tight group-hover:text-[#E50914] transition-colors">
                        {room.name}
                      </h4>
                      {room.type === 'private' ? (
                        <Lock className="w-4 h-4 text-[#E50914] shrink-0 mt-1" />
                      ) : (
                        <Radio className="w-4 h-4 text-neutral-400 group-hover:text-[#E50914] shrink-0 mt-1 transition-colors" />
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center gap-2 text-xs text-neutral-400 font-mono tabular-nums">
                      <span>{room.frequency}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{room.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {isSelected ? totalParticipants : room.peerCount} online
                      </span>
                    </div>

                    <p className="mt-3 text-sm text-neutral-300 line-clamp-2">
                      {room.description || 'Live peer-to-peer push-to-talk channel.'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {isSelected ? 'Tuned In' : 'Tap to Join →'}
                    </span>

                    {room.type === 'private' && (
                      <button
                        type="button"
                        onClick={(e) => void copyCode(room, e)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0A0A0A] border border-white/10 hover:border-[#E50914] text-xs font-mono text-neutral-200 flex items-center gap-1.5 transition-colors"
                      >
                        {copiedId === room.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#E50914]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-neutral-400" />
                            <span>{formatRoomCode(room.code)}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
