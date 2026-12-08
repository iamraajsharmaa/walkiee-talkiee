import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Download,
  Flame,
  Lock,
  Mic,
  Radio,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { InviteActionsBar } from '../components/InviteActionsBar';
import { formatRoomCode } from '../lib/roomCode';
import type { NavSection, RoomPeer, WalkieRoom } from '../types';

interface HomePageProps {
  currentRoom: WalkieRoom;
  rooms: WalkieRoom[];
  roomPeers: RoomPeer[];
  callsign: string;
  myClientId: string;
  isOnline: boolean;
  wsConnected: boolean;
  dailyStreak: number;
  activeUsersCount: number;
  isInstalled: boolean;
  onInstallClick: () => void;
  onNavigate: (route: NavSection) => void;
  onSelectRoomAndTalk: (room: WalkieRoom) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  currentRoom,
  rooms,
  roomPeers,
  callsign,
  myClientId,
  isOnline,
  wsConnected,
  dailyStreak,
  activeUsersCount,
  isInstalled,
  onInstallClick,
  onNavigate,
  onSelectRoomAndTalk,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const otherPeers = roomPeers.filter((p) => p.id !== myClientId);
  const totalParticipants = 1 + otherPeers.length;
  const publicChannels = rooms.filter((r) => r.type === 'public').slice(0, 3);

  return (
    <section className="py-6 sm:py-10 md:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Live Quick Status Strip */}
        <div className="rounded-2xl bg-[#141414] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-2 text-white font-semibold">
              {isOnline ? (
                <Wifi className="w-4 h-4 text-emerald-400" />
              ) : (
                <WifiOff className="w-4 h-4 text-amber-400" />
              )}
              <span>{!isOnline ? 'Offline Queue Mode' : wsConnected ? 'Live Sync Online' : 'Ready · RTDB'}</span>
            </span>
            <span className="text-neutral-500" aria-hidden="true">|</span>
            <span className="text-neutral-300">
              Callsign: <strong className="text-white">{callsign}</strong>
            </span>
            <span className="text-neutral-500" aria-hidden="true">|</span>
            <span className="text-neutral-300 tabular-nums">
              {activeUsersCount} Online Now
            </span>
          </div>

          <span className="flex items-center gap-1.5 text-amber-300 tabular-nums">
            <Flame className="w-4 h-4 text-[#FFB000]" />
            <span>{dailyStreak} Day Streak</span>
          </span>
        </div>

        {/* Hero & Active Room Preview Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6 flex flex-col justify-between gap-6"
          >
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[#E50914] font-semibold">
                Walkiee Talkiee · Real-Time Mobile PWA
              </p>
              <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.02]">
                Instant Voice Over Every Channel.
              </h1>
              <p className="mt-4 text-sm sm:text-base text-neutral-300 max-w-xl leading-relaxed">
                Create a private 6-character squad room, invite friends on WhatsApp with one tap, and talk live or blast quick voice alerts with zero lag.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('walkie')}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-[0_0_28px_rgba(229,9,20,0.35)] whitespace-nowrap"
                >
                  <Mic className="w-4 h-4 shrink-0" />
                  <span>Open Walkie-Talkie</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('rooms')}
                  className="btn-magnetic-red min-h-[48px] px-5 py-3 rounded-xl border border-white/15 bg-[#141414] hover:border-[#E50914] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Users className="w-4 h-4 shrink-0 text-[#E50914]" />
                  <span>Create / Join Room</span>
                </button>

                {!isInstalled && (
                  <button
                    type="button"
                    onClick={onInstallClick}
                    className="min-h-[48px] px-5 py-3 rounded-xl border border-[#E50914]/50 bg-[#0A0A0A] hover:bg-[#E50914]/15 text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0 text-[#E50914]" />
                    <span>Install App</span>
                  </button>
                )}
              </div>
            </div>

            {/* Hardware Card */}
            <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#141414] aspect-video">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/tactical_radio_hero_1796719610618.jpg"
                  alt="Matte black tactical walkie-talkie transceiver hardware with crimson indicator"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#141414] to-[#0A0A0A] p-6">
                  <Radio className="w-10 h-10 text-[#E50914]" />
                  <span className="mt-2 text-sm font-semibold text-white">Walkiee Talkiee Hardware</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex items-end p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-200 font-mono tabular-nums">
                  <span>Room: {currentRoom.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentRoom.frequency}</span>
                  <span aria-hidden="true">·</span>
                  <span>WebRTC + 60s Ephemeral Relay</span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Active Room Preview Card + Quick Jump Channels */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="lg:col-span-6 flex flex-col gap-5"
          >
            {/* Active Room Preview */}
            <div className="rounded-3xl bg-[#141414] border border-[#E50914]/50 p-5 sm:p-6 space-y-5 shadow-[0_0_32px_rgba(229,9,20,0.14)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#E50914] font-semibold">
                    Currently Tuned Room
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-bold text-white tracking-tight">
                    {currentRoom.name}
                  </h2>
                  <p className="mt-1 text-xs font-mono text-neutral-400">
                    {currentRoom.frequency} · {currentRoom.type === 'private' ? 'Private Room' : 'Public Channel'}
                  </p>
                </div>

                {currentRoom.type === 'private' && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#E50914] px-3 py-1.5 text-sm font-mono font-bold tracking-wider text-white">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{formatRoomCode(currentRoom.code)}</span>
                  </span>
                )}
              </div>

              {/* Connected Participants Preview */}
              <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    Connected Participants ({totalParticipants})
                  </span>
                  <span className="font-mono text-emerald-400">Live</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#141414] border border-white/15 px-2.5 py-1 text-xs font-mono text-white">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{callsign} (You)</span>
                  </span>
                  {otherPeers.map((peer) => (
                    <span
                      key={peer.id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#141414] border border-white/15 px-2.5 py-1 text-xs font-mono text-white"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>{peer.callsign}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Invite & Enter Room Actions */}
              <div className="space-y-3 pt-1">
                <InviteActionsBar room={currentRoom} />
                <button
                  type="button"
                  onClick={() => onNavigate('walkie')}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Go to Live Walkie-Talkie &amp; Quick Voices</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Instant Jump Public Channels */}
            <div className="rounded-3xl bg-[#141414] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-white">
                  Jump Into Public Channels
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('rooms')}
                  className="text-xs font-semibold text-[#E50914] hover:text-white transition-colors"
                >
                  All Rooms →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {publicChannels.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onSelectRoomAndTalk(room)}
                    className={`rounded-xl p-3 text-left border transition-colors ${
                      room.id === currentRoom.id
                        ? 'bg-[#E50914]/15 border-[#E50914]'
                        : 'bg-[#0A0A0A] border-white/10 hover:border-[#E50914]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-white truncate">{room.name}</p>
                    <p className="mt-0.5 text-[11px] font-mono text-neutral-400">
                      {room.frequency}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
