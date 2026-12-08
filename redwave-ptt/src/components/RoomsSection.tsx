import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BarChart2,
  Check,
  Copy,
  KeyRound,
  Lock,
  Plus,
  Radio,
  Users,
} from 'lucide-react';
import type { WalkieRoom } from '../types';

interface RoomsSectionProps {
  rooms: WalkieRoom[];
  currentRoomId: string;
  onSelectRoom: (room: WalkieRoom) => void;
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
  currentRoomId,
  onSelectRoom,
  onCreateRoom,
  onJoinByCode,
  onCreatePoll,
}) => {
  const [filter, setFilter] = useState<'all' | 'public' | 'private'>('all');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionA, setPollOptionA] = useState('');
  const [pollOptionB, setPollOptionB] = useState('');
  const [creatingPoll, setCreatingPoll] = useState(false);

  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'public' | 'private'>('public');
  const [newFrequency, setNewFrequency] = useState('147.420 MHz');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredRooms = rooms.filter((r) => {
    if (filter === 'all') return true;
    return r.type === filter;
  });

  const handleJoinCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setJoinError('Enter a valid 6-digit private room code.');
      return;
    }
    setJoining(true);
    const result = await onJoinByCode(cleaned);
    setJoining(false);
    if (result.error) {
      setJoinError(result.error);
    } else if (result.room) {
      setJoinCode('');
      onSelectRoom(result.room);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (newName.trim().length < 2) {
      setCreateError('Room name must be at least 2 characters.');
      return;
    }
    setCreating(true);
    const created = await onCreateRoom({
      name: newName.trim(),
      type: newType,
      frequency: newFrequency.trim() || '147.420 MHz',
      description: newDescription.trim() || 'Custom walkie-talkie frequency.',
    });
    setCreating(false);
    if (created) {
      setNewName('');
      setNewDescription('');
      setShowCreate(false);
      onSelectRoom(created);
    } else {
      setCreateError('Could not create room. Please try again.');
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
      document.getElementById('home')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      setCreatingPoll(false);
    }
  };

  const copyCode = async (room: WalkieRoom, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedId(room.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <section id="rooms" className="py-12 md:py-16 border-t border-white/10">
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
              Channels &amp; Private Rooms
            </h2>
            <p className="mt-2 text-sm sm:text-base text-neutral-400 max-w-2xl">
              Tune into open public lounges or launch an encrypted private room with a 6-digit shareable code. Voice audio stays strictly inside your room.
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
              onClick={() => {
                setShowPollForm((prev) => !prev);
                setShowCreate(false);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#141414] hover:border-[#E50914] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <BarChart2 className="w-4 h-4 text-[#E50914]" />
              <span>Create Poll</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCreate((prev) => !prev);
                setShowPollForm(false);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Create Room</span>
            </button>
          </div>
        </motion.div>

        {/* Join by 6-Digit Room Code Bar */}
        <form
          onSubmit={handleJoinCodeSubmit}
          className="mt-6 rounded-2xl bg-[#141414] border border-white/10 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm font-medium text-neutral-300 shrink-0">
            <KeyRound className="w-4 h-4 text-[#E50914]" />
            <span>Join Private Room</span>
          </div>
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Enter 6-digit Room Code (e.g. A7F92C)"
            maxLength={12}
            className="flex-1 min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-4 text-sm font-mono uppercase text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#E50914]"
          />
          <button
            type="submit"
            disabled={joining}
            className="btn-magnetic-red min-h-[44px] px-5 py-2.5 rounded-xl border border-white/15 bg-[#0A0A0A] text-white text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {joining ? 'Joining...' : 'Join Channel'}
          </button>
        </form>
        {joinError && <p className="mt-2 text-xs text-[#E50914]">{joinError}</p>}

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

        {/* Create Room Form Drawer */}
        {showCreate && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleCreateSubmit}
            className="mt-6 rounded-2xl bg-[#141414] border border-[#E50914]/50 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">New Walkie-Talkie Room</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-xs text-neutral-400 hover:text-white"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Room Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Midnight Convoy"
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Access Type
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value === 'private' ? 'private' : 'public')}
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-[#E50914]"
                >
                  <option value="public">Public Channel</option>
                  <option value="private">Private (6-Digit Code)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Frequency Label
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={newFrequency}
                  onChange={(e) => setNewFrequency(e.target.value)}
                  placeholder="147.420 MHz"
                  className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-3.5 text-sm font-mono text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Channel Brief
              </label>
              <input
                type="text"
                maxLength={200}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Who is this channel for?"
                className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-[#E50914]"
              />
            </div>

            {createError && <p className="text-xs text-[#E50914]">{createError}</p>}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {creating ? 'Launching...' : 'Launch Room'}
              </button>
            </div>
          </motion.form>
        )}

        {/* Room Cards Grid */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRooms.map((room, index) => {
            const isSelected = room.id === currentRoomId;
            return (
              <motion.div
                key={room.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.25) }}
                onClick={() => onSelectRoom(room)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRoom(room);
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
                    <h3 className="font-display text-2xl font-bold text-white tracking-tight group-hover:text-[#E50914] transition-colors">
                      {room.name}
                    </h3>
                    {room.type === 'private' ? (
                      <Lock className="w-4 h-4 text-[#E50914] shrink-0 mt-1" />
                    ) : (
                      <Radio className="w-4 h-4 text-neutral-400 group-hover:text-[#E50914] shrink-0 mt-1 transition-colors" />
                    )}
                  </div>

                  {/* Unboxed Metadata */}
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-neutral-400 font-mono tabular-nums">
                    <span>{room.frequency}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{room.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {room.peerCount} online
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-neutral-300 line-clamp-2">
                    {room.description || 'Live peer-to-peer push-to-talk channel.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    {isSelected ? 'Tuned In' : 'Tune Channel →'}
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
                          <span>{room.code}</span>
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
    </section>
  );
};
