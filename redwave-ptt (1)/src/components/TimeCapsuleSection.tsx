import React, { useEffect, useRef, useState } from 'react';
import { Clock, Lock, Mic, Play, Send, Square, Trash2, Unlock } from 'lucide-react';
import type { TimeCapsuleClip } from '../types';

interface TimeCapsuleSectionProps {
  currentRoomId: string;
  currentRoomName: string;
  volume: number;
  isMuted: boolean;
  capsules: TimeCapsuleClip[];
  onSendCapsule: (payload: { label: string; unlockAt: number; audioDataUrl: string }) => Promise<void>;
  onDeleteCapsule: (id: string) => Promise<void>;
}

const DELAY_OPTIONS = [
  { label: '1 min', ms: 60_000 },
  { label: '1 hour', ms: 3_600_000 },
  { label: '6 hours', ms: 21_600_000 },
  { label: '24 hours', ms: 86_400_000 },
];

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return 'Unlocked';
  const totalSec = Math.ceil(msRemaining / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export const TimeCapsuleSection: React.FC<TimeCapsuleSectionProps> = ({
  currentRoomId,
  currentRoomName,
  volume,
  isMuted,
  capsules,
  onSendCapsule,
  onDeleteCapsule,
}) => {
  const [label, setLabel] = useState('');
  const [selectedDelayMs, setSelectedDelayMs] = useState<number>(DELAY_OPTIONS[1].ms);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [playingId, setPlayingId] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const roomCapsules = capsules.filter((c) => c.roomId === currentRoomId);

  const startRecording = async () => {
    setRecError(null);
    setRecordedUrl(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      let rec: MediaRecorder;
      try {
        rec =
          typeof MediaRecorder.isTypeSupported === 'function' &&
          MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 16000 })
            : new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
      } catch {
        rec = new MediaRecorder(stream);
      }

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        for (const t of stream.getTracks()) t.stop();
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setRecordedUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };
      rec.start(100);
      recorderRef.current = rec;
      setIsRecording(true);
    } catch {
      setRecError('Allow microphone access to record a Voice Time Capsule.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleLockAndSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordedUrl || sending) return;
    setSending(true);
    try {
      await onSendCapsule({
        label: label.trim() || 'Future Drop',
        unlockAt: Date.now() + selectedDelayMs,
        audioDataUrl: recordedUrl,
      });
      setLabel('');
      setRecordedUrl(null);
    } finally {
      setSending(false);
    }
  };

  const handlePlayCapsule = (capsule: TimeCapsuleClip) => {
    if (capsule.unlockAt > nowMs || isMuted) return;
    setPlayingId(capsule.id);
    const audio = new Audio(capsule.audioDataUrl);
    audio.volume = volume;
    audio.onended = () => setPlayingId(null);
    void audio.play().catch(() => setPlayingId(null));
  };

  return (
    <section className="rounded-3xl bg-[#141414] border border-white/10 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white tracking-tight">
            Scheduled Voice Time Capsules
          </h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            Channel: {currentRoomName} · Exempt from 60s auto-purge until unlock
          </p>
        </div>
        <span className="text-xs font-mono text-neutral-300 tabular-nums">
          {roomCapsules.length} {roomCapsules.length === 1 ? 'capsule' : 'capsules'}
        </span>
      </div>

      <form onSubmit={handleLockAndSend} className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-4">
          <label htmlFor="capsule-label" className="block text-xs text-neutral-400 mb-1.5">
            Capsule Note Title
          </label>
          <input
            id="capsule-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={50}
            placeholder="Midnight check-in..."
            className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/15 px-3.5 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#E50914]"
          />
        </div>

        <div className="lg:col-span-4">
          <span className="block text-xs text-neutral-400 mb-1.5">Unlock Timer</span>
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#0A0A0A] border border-white/10">
            {DELAY_OPTIONS.map((opt) => {
              const active = selectedDelayMs === opt.ms;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSelectedDelayMs(opt.ms)}
                  className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-[#E50914] text-white' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 flex items-center gap-2">
          {!isRecording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="flex-1 min-h-[44px] px-4 rounded-xl border border-white/15 bg-[#0A0A0A] hover:border-[#E50914] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Mic className="w-4 h-4 text-[#E50914]" />
              <span>{recordedUrl ? 'Re-Record' : 'Record Capsule'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#E50914] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop Mic</span>
            </button>
          )}

          <button
            type="submit"
            disabled={!recordedUrl || sending}
            className="min-h-[44px] px-4 rounded-xl bg-[#E50914] hover:bg-[#c80812] disabled:opacity-40 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Lock</span>
          </button>
        </div>
      </form>

      {recError && <p className="mt-2 text-xs text-[#E50914]">{recError}</p>}

      {roomCapsules.length > 0 && (
        <div className="mt-4 divide-y divide-white/10 border-t border-white/10">
          {roomCapsules.map((cap) => {
            const remaining = cap.unlockAt - nowMs;
            const unlocked = remaining <= 0;
            const isPlaying = playingId === cap.id;

            return (
              <div
                key={cap.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    {unlocked ? (
                      <Unlock className="w-4 h-4 text-[#39FF14] shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#FFB000] shrink-0" />
                    )}
                    <span className="truncate">{cap.label}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-neutral-400 font-mono tabular-nums">
                    <span>From: {cap.senderCallsign}</span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatCountdown(remaining)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!unlocked || isMuted}
                    onClick={() => handlePlayCapsule(cap)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      unlocked
                        ? 'bg-[#0A0A0A] border-[#39FF14]/50 text-[#39FF14] hover:bg-[#39FF14]/10 disabled:opacity-40'
                        : 'bg-[#0A0A0A] border-white/10 text-neutral-500 cursor-not-allowed'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isPlaying ? 'Playing...' : unlocked ? 'Play' : 'Locked'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteCapsule(cap.id)}
                    aria-label="Delete time capsule"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#0A0A0A] border border-white/10 text-neutral-400 hover:text-[#E50914] hover:border-[#E50914] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
