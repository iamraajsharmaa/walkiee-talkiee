import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Battery,
  BatteryCharging,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flame,
  Lock,
  Mic,
  Palette,
  Radio,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { formatRoomCode } from '../lib/roomCode';
import { WALKIE_SKINS } from '../lib/skinThemes';
import { InviteActionsBar } from './InviteActionsBar';
import { ReactionSnapModal } from './ReactionSnapModal';
import type {
  QueuedVoiceClip,
  ReactionSnap,
  RoomPeer,
  SquadPoll,
  WalkieRoom,
  WalkieSkin,
} from '../types';

interface TransceiverSectionProps {
  rooms: WalkieRoom[];
  currentRoom: WalkieRoom;
  onSelectRoom: (room: WalkieRoom) => void;
  onNavigateRooms: () => void;
  callsign: string;
  myClientId: string;
  volume: number;
  onVolumeChange: (val: number) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  isDnd: boolean;
  onToggleDnd: () => void;
  skin: WalkieSkin;
  onSelectSkin: (skin: WalkieSkin) => void;
  dailyStreak: number;
  isOnline: boolean;
  wsConnected: boolean;
  roomPeers: RoomPeer[];
  isTransmitting: boolean;
  receivingFrom: string | null;
  micError: string | null;
  queuedClips: QueuedVoiceClip[];
  waveformLevels: number[];
  myBattery: { level: number; charging: boolean } | null;
  liveCaption: { speaker: string; text: string } | null;
  activePoll: SquadPoll | null;
  activeSnap: ReactionSnap | null;
  hasReplayClip: boolean;
  onCastVote: (choice: 'A' | 'B') => Promise<void>;
  onSendReactionSnap: (imageDataUrl: string) => Promise<void>;
  onReplayLastClip: () => void;
  onStartPTT: () => void;
  onStopPTT: () => void;
  isInstalled: boolean;
  onInstallClick: () => void;
}

export const TransceiverSection: React.FC<TransceiverSectionProps> = ({
  rooms,
  currentRoom,
  onSelectRoom,
  onNavigateRooms,
  callsign,
  myClientId,
  volume,
  onVolumeChange,
  isMuted,
  onToggleMute,
  isDnd,
  onToggleDnd,
  skin,
  onSelectSkin,
  dailyStreak,
  isOnline,
  wsConnected,
  roomPeers,
  isTransmitting,
  receivingFrom,
  micError,
  queuedClips,
  waveformLevels,
  myBattery,
  liveCaption,
  activePoll,
  activeSnap,
  hasReplayClip,
  onCastVote,
  onSendReactionSnap,
  onReplayLastClip,
  onStartPTT,
  onStopPTT,
  isInstalled,
  onInstallClick,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [snapModalOpen, setSnapModalOpen] = useState(false);
  const [lcdNow, setLcdNow] = useState(() => Date.now());
  const [copiedCode, setCopiedCode] = useState(false);

  const otherPeers = roomPeers.filter((p) => p.id !== myClientId);
  const totalParticipants = 1 + otherPeers.length;

  const activeTheme = WALKIE_SKINS.find((s) => s.id === skin) || WALKIE_SKINS[0];

  // Spacebar Push-to-Talk keyboard support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      onStartPTT();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      onStopPTT();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [onStartPTT, onStopPTT]);

  // 1-second ticker while a reaction snap or active poll countdown is displayed on the LCD
  useEffect(() => {
    if (!activeSnap && (!activePoll || activePoll.ended)) return;
    setLcdNow(Date.now());
    const id = window.setInterval(() => setLcdNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [activeSnap, activePoll]);

  const currentIdx = rooms.findIndex((r) => r.id === currentRoom.id);
  const stepChannel = (dir: -1 | 1) => {
    if (rooms.length === 0) return;
    const base = currentIdx === -1 ? 0 : currentIdx;
    const nextIdx = (base + dir + rooms.length) % rooms.length;
    onSelectRoom(rooms[nextIdx]);
  };

  const lcdStatus = isTransmitting
    ? 'TX ACTIVE'
    : isDnd
    ? 'DND SILENT'
    : receivingFrom
    ? 'INCOMING VOICE...'
    : !isOnline
    ? 'OFFLINE QUEUE'
    : wsConnected
    ? 'ONLINE · LISTENING'
    : 'RTDB / READY';

  const signalBars = !isOnline ? 1 : wsConnected ? 4 : 3;

  const peerWithBattery = roomPeers.find((p) => typeof p.batteryLevel === 'number');
  const batteryDisplay = peerWithBattery
    ? {
        label: peerWithBattery.callsign,
        level: peerWithBattery.batteryLevel as number,
        charging: Boolean(peerWithBattery.batteryCharging),
      }
    : myBattery
    ? {
        label: 'You',
        level: myBattery.level,
        charging: myBattery.charging,
      }
    : null;

  return (
    <section id="walkie-transceiver" className="py-5 sm:py-8 md:py-10">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Side Room Controls & Hardware Card (Desktop Right / Mobile Second) */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="order-2 lg:order-2 lg:col-span-5 flex flex-col justify-between gap-5"
          >
            <div className="rounded-3xl bg-[#141414] border border-white/10 p-5 space-y-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#E50914] font-semibold">
                  Live Walkie-Talkie Room
                </p>
                <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
                  {currentRoom.name}
                </h1>
                <p className="mt-1 text-xs font-mono text-neutral-400">
                  {currentRoom.frequency} ·{' '}
                  {currentRoom.type === 'private'
                    ? `Private Code: ${formatRoomCode(currentRoom.code)}`
                    : 'Public Channel'}
                </p>
              </div>

              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
                Hold the big Crimson Red <strong className="text-white">HOLD TO TALK</strong> button (or Spacebar) to talk live, or blast instant Quick Voices below.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onNavigateRooms}
                  className="btn-magnetic-red min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-[#0A0A0A] hover:border-[#E50914] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Users className="w-4 h-4 shrink-0 text-[#E50914]" />
                  <span>Switch or Create Room</span>
                </button>
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={onInstallClick}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Install App</span>
                  </button>
                )}
              </div>
            </div>

            {/* Hardware Showcase Card */}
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
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex items-end p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-200 font-mono tabular-nums">
                  <span>Callsign: {callsign}</span>
                  <span aria-hidden="true">·</span>
                  <span>Freq: {currentRoom.frequency}</span>
                  <span aria-hidden="true">·</span>
                  <span>60s Ephemeral Voice Relay</span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Interactive 3D Tactical Walkie-Talkie (Mobile First / Desktop Left) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="order-1 lg:order-1 lg:col-span-7"
          >
            <div
              className={`h-full rounded-3xl border p-4 sm:p-6 flex flex-col justify-between gap-4 transition-colors duration-200 walkie-chassis-3d ${activeTheme.chassisBg} ${activeTheme.chassisBorder}`}
            >
              {/* 1-Click Theme / Skin Switcher Row */}
              <div className="flex flex-col gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-300">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Palette className="w-3.5 h-3.5" style={{ color: activeTheme.accentHex }} />
                    <span>Chassis Skin</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-mono tabular-nums text-amber-300">
                    <Flame className="w-3.5 h-3.5 text-[#FFB000]" />
                    <span>
                      {dailyStreak} {dailyStreak === 1 ? 'Day' : 'Days'} Streak
                    </span>
                  </span>
                </div>

                <div
                  role="group"
                  aria-label="Walkie-talkie skin switcher"
                  className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl border border-white/10 ${activeTheme.innerSurfaceBg}`}
                >
                  {WALKIE_SKINS.map((item) => {
                    const selected = item.id === activeTheme.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectSkin(item.id)}
                        aria-pressed={selected}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate flex items-center justify-center gap-1.5 ${
                          selected
                            ? 'bg-white/15 text-white border border-white/25'
                            : 'text-neutral-400 hover:text-white border border-transparent'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: item.accentHex }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Top Radio Status, LED, DND & Volume Strip */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-label={isTransmitting ? 'Transmitting' : receivingFrom ? 'Receiving' : 'Standby'}
                    style={
                      isTransmitting
                        ? { backgroundColor: '#E50914', boxShadow: '0 0 16px #E50914' }
                        : receivingFrom && !isDnd
                        ? { backgroundColor: activeTheme.accentHex, boxShadow: `0 0 12px ${activeTheme.accentHex}` }
                        : isDnd
                        ? { backgroundColor: '#FFB000', boxShadow: '0 0 10px #FFB000' }
                        : undefined
                    }
                    className={`w-3.5 h-3.5 rounded-full shrink-0 transition-all duration-150 ${
                      !isTransmitting && !(receivingFrom && !isDnd) && !isDnd ? 'bg-neutral-700' : ''
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {isTransmitting
                        ? 'Transmitting Live'
                        : isDnd
                        ? 'Do Not Disturb'
                        : receivingFrom
                        ? `Incoming: ${receivingFrom}`
                        : !isOnline
                        ? 'Offline Mode'
                        : 'Ready · Push-to-Talk'}
                    </div>
                    <div className="text-xs text-neutral-400 font-mono tabular-nums truncate">
                      {totalParticipants} {totalParticipants === 1 ? 'participant' : 'participants'} in room · {callsign}
                    </div>
                  </div>
                </div>

                {/* DND + Volume + Mute Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleDnd}
                    aria-pressed={isDnd}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                      isDnd
                        ? 'bg-[#FFB000]/20 border-[#FFB000] text-[#FFB000]'
                        : `${activeTheme.innerSurfaceBg} border-white/15 text-neutral-200 hover:border-white/40`
                    }`}
                  >
                    DND
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                    aria-label="Radio volume"
                    className="hidden sm:block w-16 accent-[#E50914] cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Unmute speaker' : 'Mute speaker'}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border text-neutral-200 hover:border-white/40 transition-colors ${activeTheme.innerSurfaceBg} border-white/15`}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4 text-[#E50914]" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Glowing Skin-Aware Retro-Modern LCD Screen */}
              <div
                className={`rounded-2xl border p-3.5 sm:p-4 font-mono transition-colors ${activeTheme.lcdBg} ${activeTheme.lcdBorder} ${activeTheme.lcdGlow}`}
              >
                {/* LCD Top Row: Channel Code & Signal Bars */}
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-semibold tracking-wider truncate ${activeTheme.lcdText}`}>
                    CH: {currentRoom.name.toUpperCase()} ·{' '}
                    {currentRoom.type === 'private' ? formatRoomCode(currentRoom.code) : 'PUBLIC'}
                  </span>

                  <div
                    className="flex items-end gap-0.5 shrink-0"
                    aria-label={`Signal strength ${signalBars} of 4`}
                  >
                    {[1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        style={{
                          height: `${bar * 3 + 3}px`,
                          backgroundColor:
                            bar <= signalBars ? activeTheme.accentHex : 'rgba(255,255,255,0.16)',
                        }}
                        className="w-1 rounded-xs transition-colors"
                      />
                    ))}
                  </div>
                </div>

                {/* LCD Center Status Readout + Real-Time Battery & Charging Flex */}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`text-xs sm:text-sm font-bold tracking-widest truncate ${
                      isTransmitting
                        ? 'text-[#E50914]'
                        : isDnd
                        ? 'text-[#FFB000]'
                        : activeTheme.lcdText
                    }`}
                  >
                    {lcdStatus}
                  </span>

                  <div className="flex items-center gap-3 shrink-0 text-[11px] tabular-nums">
                    {batteryDisplay && (
                      <span
                        className={`flex items-center gap-1 ${activeTheme.lcdSubText}`}
                        title="Live device battery status"
                      >
                        {batteryDisplay.charging ? (
                          <BatteryCharging className="w-3.5 h-3.5" />
                        ) : (
                          <Battery className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {batteryDisplay.label}: {batteryDisplay.level}%
                          {batteryDisplay.charging ? ' ⚡' : ''}
                        </span>
                      </span>
                    )}
                    <span className={activeTheme.lcdSubText}>{currentRoom.frequency}</span>
                  </div>
                </div>

                {/* LCD Animated Audio Waveform Visualizer */}
                <div className="mt-3 h-12 sm:h-14 flex items-end justify-center gap-1 sm:gap-1.5 px-1">
                  {waveformLevels.map((level, i) => (
                    <div
                      key={i}
                      style={{
                        height: `${Math.round(level * 100)}%`,
                        transition: 'height 70ms linear',
                      }}
                      className={`w-1.5 sm:w-2 rounded-sm ${
                        isTransmitting
                          ? activeTheme.waveTx
                          : receivingFrom && !isDnd
                          ? activeTheme.waveRx
                          : activeTheme.waveIdle
                      }`}
                    />
                  ))}
                </div>

                {/* LCD Live Speech Captions Bar */}
                {liveCaption && (
                  <div className="mt-2.5 pt-2 border-t border-white/10 text-[11px] leading-snug">
                    <span className={`font-semibold ${activeTheme.lcdSubText}`}>
                      {liveCaption.speaker}:{' '}
                    </span>
                    <span className="text-white/95">{liveCaption.text}</span>
                  </div>
                )}

                {/* LCD 10-Second GameBoy Pixel Reaction Snap */}
                {activeSnap && (
                  <div className="mt-3 pt-2.5 border-t border-white/15">
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className={`font-semibold ${activeTheme.lcdText}`}>
                        SNAP FROM {activeSnap.senderCallsign.toUpperCase()}
                      </span>
                      <span className="tabular-nums text-[#FFB000]">
                        {Math.max(0, Math.ceil((activeSnap.expiresAt - lcdNow) / 1000))}s
                      </span>
                    </div>
                    <div className="rounded-xl overflow-hidden border border-[#9BBC0F]/50 bg-[#0F380F] max-h-40 flex items-center justify-center">
                      <img
                        src={activeSnap.imageDataUrl}
                        alt={`8-bit GameBoy reaction snap from ${activeSnap.senderCallsign}`}
                        style={{ imageRendering: 'pixelated' }}
                        className="w-full max-h-40 object-contain"
                      />
                    </div>
                  </div>
                )}

                {/* LCD Live Squad Voice Poll (A/B Vote) */}
                {activePoll && (() => {
                  const total = activePoll.votesA + activePoll.votesB;
                  const pctA = total > 0 ? Math.round((activePoll.votesA / total) * 100) : 0;
                  const pctB = total > 0 ? Math.round((activePoll.votesB / total) * 100) : 0;
                  const pollClosed = activePoll.ended || lcdNow >= activePoll.endsAt;
                  const secsLeft = Math.max(0, Math.ceil((activePoll.endsAt - lcdNow) / 1000));

                  return (
                    <div className="mt-3 pt-2.5 border-t border-white/15 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={`font-bold truncate ${activeTheme.lcdText}`}>
                          POLL · {activePoll.question}
                        </span>
                        <span className="tabular-nums shrink-0 text-[#FFB000]">
                          {pollClosed ? 'ENDED' : `${secsLeft}s`}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(['A', 'B'] as const).map((choice) => {
                          const label = choice === 'A' ? activePoll.optionA : activePoll.optionB;
                          const votes = choice === 'A' ? activePoll.votesA : activePoll.votesB;
                          const pct = choice === 'A' ? pctA : pctB;
                          const isMine = activePoll.myVote === choice;
                          return (
                            <button
                              key={choice}
                              type="button"
                              disabled={pollClosed}
                              onClick={() => void onCastVote(choice)}
                              className={`relative overflow-hidden rounded-xl border p-2 text-left transition-colors min-h-[44px] ${
                                isMine
                                  ? 'border-white/70 bg-white/15'
                                  : 'border-white/15 bg-black/40 hover:border-white/40'
                              } disabled:cursor-default`}
                            >
                              <div
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: activeTheme.accentHex,
                                }}
                                className="absolute inset-y-0 left-0 opacity-25 transition-[width] duration-300"
                              />
                              <div className="relative flex items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-white truncate">
                                  [{choice}] {label}
                                </span>
                                <span className="tabular-nums text-[11px] text-neutral-200 shrink-0">
                                  {pct}% ({votes})
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Replay + Reaction Snap Hardware Action Bar */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!hasReplayClip || isMuted || isDnd}
                  onClick={onReplayLastClip}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-40 ${activeTheme.innerSurfaceBg} border-white/15 text-neutral-100 hover:border-white/40`}
                >
                  <RotateCcw className="w-4 h-4 shrink-0" style={{ color: activeTheme.accentHex }} />
                  <span>Replay Last Clip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSnapModalOpen(true)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${activeTheme.innerSurfaceBg} border-white/15 text-neutral-100 hover:border-white/40`}
                >
                  <Camera className="w-4 h-4 shrink-0" style={{ color: activeTheme.accentHex }} />
                  <span>Reaction Snap</span>
                </button>
              </div>

              {/* Channel Selector Knob Row */}
              <div className={`rounded-2xl border border-white/10 p-3 ${activeTheme.innerSurfaceBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => stepChannel(-1)}
                    aria-label="Previous channel"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-black/40 border border-white/10 hover:border-white/40 text-white transition-colors shrink-0"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  <div className="flex-1 min-w-0 px-1">
                    <label htmlFor="channel-select" className="sr-only">
                      Active Channel
                    </label>
                    <select
                      id="channel-select"
                      value={currentRoom.id}
                      onChange={(e) => {
                        const found = rooms.find((r) => r.id === e.target.value);
                        if (found) onSelectRoom(found);
                      }}
                      className="w-full bg-transparent text-center font-display text-xl sm:text-2xl font-bold text-white focus:outline-none cursor-pointer truncate"
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id} className="bg-[#141414] text-white text-base">
                          {r.name} ({r.frequency})
                        </option>
                      ))}
                    </select>
                    <div className="mt-0.5 flex flex-wrap items-center justify-center gap-2 text-xs text-neutral-400 font-mono">
                      {currentRoom.type === 'private' ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#E50914] px-2 py-0.5 text-white font-bold tracking-wider">
                            <Lock className="w-3 h-3" />
                            <span>{formatRoomCode(currentRoom.code)}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(formatRoomCode(currentRoom.code));
                              setCopiedCode(true);
                              setTimeout(() => setCopiedCode(false), 1600);
                            }}
                            className="inline-flex items-center gap-1 text-neutral-200 hover:text-white underline underline-offset-2"
                          >
                            {copiedCode ? <Check className="w-3 h-3 text-[#E50914]" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                          </button>
                        </>
                      ) : (
                        <span>Public Channel · {currentRoom.frequency}</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => stepChannel(1)}
                    aria-label="Next channel"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-black/40 border border-white/10 hover:border-white/40 text-white transition-colors shrink-0"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {/* 1-Click WhatsApp Invite & Copy Invite Link for Every Active Room */}
                <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-neutral-400">
                    Invite to {currentRoom.name}
                  </span>
                  <InviteActionsBar room={currentRoom} compact />
                </div>
              </div>

              {/* Connected Participants Roster & Speaker Grille */}
              <div className={`rounded-2xl border border-white/10 p-3 radio-grille space-y-2 ${activeTheme.innerSurfaceBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-300">
                  <span className="font-semibold text-white">
                    Connected Participants ({totalParticipants})
                  </span>
                  {!isOnline && (
                    <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                      <WifiOff className="w-3.5 h-3.5" />
                      Offline Queue
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/50 border border-white/15 px-2.5 py-1 text-[11px] font-mono text-white">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{callsign} (You)</span>
                  </span>
                  {otherPeers.map((peer) => (
                    <span
                      key={peer.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg bg-black/50 border px-2.5 py-1 text-[11px] font-mono text-white ${
                        peer.isTalking ? 'border-[#E50914]' : 'border-white/15'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>
                        {peer.callsign}
                        {peer.isTalking ? ' · TX' : ''}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Error or Offline Queue Notice */}
              {(micError || queuedClips.length > 0) && (
                <div className={`rounded-xl border border-white/10 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${activeTheme.innerSurfaceBg}`}>
                  {micError ? (
                    <span className="text-[#E50914] font-medium">{micError}</span>
                  ) : (
                    <span className="text-neutral-300 tabular-nums">
                      {queuedClips.length} voice {queuedClips.length === 1 ? 'clip' : 'clips'} queued offline — auto-sends on reconnect
                    </span>
                  )}
                </div>
              )}

              {/* Tactile 3D Thumb-Friendly PTT Button */}
              <div className="flex flex-col items-center gap-2 pt-1">
                <button
                  type="button"
                  data-active={isTransmitting}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onStartPTT();
                  }}
                  onPointerUp={() => onStopPTT()}
                  onPointerLeave={() => {
                    if (isTransmitting) onStopPTT();
                  }}
                  onPointerCancel={() => {
                    if (isTransmitting) onStopPTT();
                  }}
                  className={`ptt-button-chassis select-none touch-none w-full sm:w-72 h-24 rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-white ${
                    isTransmitting
                      ? `${activeTheme.pttActiveBg} ${activeTheme.pttActiveBorder}`
                      : `${activeTheme.pttIdleBg} ${activeTheme.pttIdleBorder}`
                  }`}
                >
                  <Mic className={`w-7 h-7 ${isTransmitting ? 'scale-110 transition-transform' : ''}`} />
                  <span className="font-display text-xl font-bold tracking-wider uppercase">
                    {isTransmitting ? 'Transmitting...' : 'Hold to Talk'}
                  </span>
                </button>
                <p className="text-[11px] text-neutral-400 text-center">
                  Hold button or Spacebar to talk · Release to send
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <ReactionSnapModal
        open={snapModalOpen}
        volume={volume}
        isMuted={isMuted}
        onClose={() => setSnapModalOpen(false)}
        onSendSnap={onSendReactionSnap}
      />
    </section>
  );
};
