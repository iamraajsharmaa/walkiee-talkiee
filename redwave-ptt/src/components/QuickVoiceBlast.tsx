import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellRing,
  Check,
  CheckSquare,
  Mic,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  deleteCustomVoice,
  deleteFriendContact,
  getCustomVoices,
  getSavedFriends,
  saveCustomVoice,
  saveFriendContact,
} from '../lib/offlineDb';
import {
  playBlastAudio,
  QUICK_VOICE_PRESETS,
  requestPushNotificationPermission,
} from '../lib/quickVoices';
import { InviteActionsBar } from './InviteActionsBar';
import type {
  CustomVoiceClip,
  FriendContact,
  OnlineOperator,
  QuickVoicePreset,
  RoomPeer,
  VoiceBlastEvent,
  WalkieRoom,
} from '../types';

interface QuickVoiceBlastProps {
  myCallsign: string;
  myClientId: string;
  currentRoom: WalkieRoom;
  roomPeers: RoomPeer[];
  onlineOperators: OnlineOperator[];
  volume: number;
  isMuted: boolean;
  lastReceivedBlast: VoiceBlastEvent | null;
  onSendBlast: (payload: {
    targetPeerIds: string[];
    targetCallsigns: string[];
    broadcastRoom?: boolean;
    presetId?: string;
    label: string;
    emoji: string;
    isCustom: boolean;
    audioDataUrl?: string;
  }) => Promise<void>;
}

const CUSTOM_EMOJIS = ['🎙️', '🏋️', '🥟', '☕', '🎮', '🚗', '🔥', '⚡'];

export const QuickVoiceBlast: React.FC<QuickVoiceBlastProps> = ({
  myCallsign,
  myClientId,
  currentRoom,
  roomPeers,
  onlineOperators,
  volume,
  isMuted,
  lastReceivedBlast,
  onSendBlast,
}) => {
  const currentRoomName = currentRoom.name;
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  const [savedFriends, setSavedFriends] = useState<FriendContact[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [friendCallsignInput, setFriendCallsignInput] = useState('');

  const [customVoices, setCustomVoices] = useState<CustomVoiceClip[]>([]);
  const [showRecorder, setShowRecorder] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [customLabel, setCustomLabel] = useState('');
  const [customEmoji, setCustomEmoji] = useState('🎙️');
  const [recError, setRecError] = useState<string | null>(null);

  const [activePulseId, setActivePulseId] = useState<string | null>(null);
  const [blastNotice, setBlastNotice] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recStartRef = useRef<number>(0);

  // Load saved friends & custom voices from IndexedDB
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [friends, voices] = await Promise.all([getSavedFriends(), getCustomVoices()]);
      if (!mounted) return;
      setSavedFriends(friends);
      setCustomVoices(voices);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const roomPeerIds = useMemo(() => new Set(roomPeers.map((p) => p.id)), [roomPeers]);
  const otherRoomPeersCount = useMemo(
    () => roomPeers.filter((p) => p.id !== myClientId).length,
    [roomPeers, myClientId],
  );

  // Merge room peers + online operators (excluding self) + saved friends cleanly
  const combinedFriends = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        callsign: string;
        peerId?: string;
        isOnline: boolean;
        inRoom: boolean;
        savedId?: string;
      }
    >();

    for (const p of roomPeers) {
      if (p.id === myClientId) continue;
      const upper = p.callsign.trim().toUpperCase();
      map.set(upper, {
        key: upper,
        callsign: upper,
        peerId: p.id,
        isOnline: true,
        inRoom: true,
      });
    }

    for (const op of onlineOperators) {
      if (op.id === myClientId) continue;
      const upper = op.callsign.trim().toUpperCase();
      const existing = map.get(upper);
      if (existing) continue;
      map.set(upper, {
        key: upper,
        callsign: upper,
        peerId: op.id,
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

  const allSelected =
    combinedFriends.length > 0 &&
    combinedFriends.every((f) => selectedKeys.includes(f.key));

  const toggleFriend = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(combinedFriends.map((f) => f.key));
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendCallsignInput.trim().toUpperCase().slice(0, 24);
    if (cleaned.length < 2) return;
    const friend: FriendContact = {
      id: `friend-${cleaned}`,
      callsign: cleaned,
      name: cleaned,
      addedAt: Date.now(),
    };
    await saveFriendContact(friend);
    const updated = await getSavedFriends();
    setSavedFriends(updated);
    setSelectedKeys((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
    setFriendCallsignInput('');
    setShowAddFriend(false);
  };

  const handleRemoveSavedFriend = async (id: string, key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteFriendContact(id);
    setSavedFriends(await getSavedFriends());
    setSelectedKeys((prev) => prev.filter((k) => k !== key));
  };

  const handleEnableNotifications = async () => {
    const res = await requestPushNotificationPermission();
    setNotifPerm(res);
  };

  const fireBlast = async (params: {
    pulseId: string;
    presetId?: string;
    label: string;
    emoji: string;
    isCustom: boolean;
    audioDataUrl?: string;
  }) => {
    setActivePulseId(params.pulseId);
    setTimeout(() => setActivePulseId((cur) => (cur === params.pulseId ? null : cur)), 650);

    // Play the crisp audio clip immediately on tap
    void playBlastAudio(
      {
        presetId: params.presetId,
        label: params.label,
        isCustom: params.isCustom,
        audioDataUrl: params.audioDataUrl,
      },
      volume,
      isMuted,
    );

    const targets = combinedFriends.filter((f) => selectedKeys.includes(f.key));
    const targetPeerIds = targets.map((t) => t.peerId).filter((v): v is string => Boolean(v));
    const targetCallsigns = targets.map((t) => t.callsign);
    const broadcastRoom = targets.length === 0;

    await onSendBlast({
      targetPeerIds,
      targetCallsigns,
      broadcastRoom,
      presetId: params.presetId,
      label: params.label,
      emoji: params.emoji,
      isCustom: params.isCustom,
      audioDataUrl: params.audioDataUrl,
    });

    if (targets.length > 0) {
      setBlastNotice(
        `Blasted "${params.label}" ${params.emoji} to ${targets.length} ${
          targets.length === 1 ? 'friend' : 'friends'
        }`,
      );
    } else if (otherRoomPeersCount > 0) {
      setBlastNotice(
        `Blasted "${params.label}" ${params.emoji} live to ${otherRoomPeersCount} ${
          otherRoomPeersCount === 1 ? 'friend' : 'friends'
        } in ${currentRoomName}`,
      );
    } else {
      setBlastNotice(`Broadcasted "${params.label}" ${params.emoji} to ${currentRoomName}`);
    }
    setTimeout(() => setBlastNotice(null), 2800);
  };

  // Custom Voice Recording (up to 15 seconds)
  const startCustomRecording = async () => {
    setRecError(null);
    setRecordedAudioUrl(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        for (const track of stream.getTracks()) track.stop();
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setRecordedAudioUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(100);
      mediaRecorderRef.current = recorder;
      recStartRef.current = Date.now();
      setIsRecording(true);
      setRecSeconds(0);

      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recStartRef.current) / 1000);
        setRecSeconds(elapsed);
        if (elapsed >= 15) {
          stopCustomRecording();
        }
      }, 250);
    } catch {
      setRecError('Microphone access is needed to record a custom voice clip.');
    }
  };

  const stopCustomRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSaveCustomVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordedAudioUrl || customLabel.trim().length < 2) {
      setRecError('Record your clip and add a short label first.');
      return;
    }
    const newClip: CustomVoiceClip = {
      id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: customLabel.trim().slice(0, 48),
      emoji: customEmoji,
      audioDataUrl: recordedAudioUrl,
      durationMs: Math.max(500, recSeconds * 1000),
      createdAt: Date.now(),
    };
    await saveCustomVoice(newClip);
    setCustomVoices(await getCustomVoices());
    setCustomLabel('');
    setRecordedAudioUrl(null);
    setRecSeconds(0);
    setShowRecorder(false);
  };

  const handleDeleteCustomVoice = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteCustomVoice(id);
    setCustomVoices(await getCustomVoices());
  };

  return (
    <div className="mt-10 rounded-3xl bg-[#141414] border border-white/12 p-5 sm:p-7 space-y-6">
      {/* Header + Push Notification Permission Control */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Quick Voice Alerts &amp; Multi-Friend Blast
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            Select friends, tap any voice card, and blast instant spoken alerts with push playback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
                notifPerm === 'granted'
                  ? 'bg-[#0A0A0A] border-white/15 text-neutral-200'
                  : 'bg-[#E50914] border-[#E50914] text-white hover:bg-[#c80812]'
              }`}
            >
              {notifPerm === 'granted' ? (
                <>
                  <BellRing className="w-4 h-4 text-[#E50914]" />
                  <span>Voice Push Alerts On</span>
                </>
              ) : (
                <>
                  <Bell className="w-4 h-4" />
                  <span>Enable Voice Alerts</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowRecorder((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0A0A0A] border border-[#E50914]/60 hover:bg-[#E50914] text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Record Custom Voice</span>
          </button>
        </div>
      </div>

      {/* Live Incoming Voice Blast Banner */}
      <AnimatePresence>
        {lastReceivedBlast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl bg-[#0A0A0A] border border-[#E50914] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_0_24px_rgba(229,9,20,0.22)]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Volume2 className="w-5 h-5 text-[#E50914] shrink-0" />
              <p className="text-sm font-medium text-white truncate">
                <span className="font-semibold">{lastReceivedBlast.senderCallsign}</span> sent:{' '}
                <span>{lastReceivedBlast.label}</span> {lastReceivedBlast.emoji}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void playBlastAudio(lastReceivedBlast, volume, isMuted)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#E50914] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Replay</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Select Friends Multi-Select Bar */}
      <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-300">
            <Users className="w-4 h-4 text-[#E50914]" />
            <span className="flex flex-wrap items-center gap-2">
              <span>
                {selectedKeys.length > 0
                  ? `Targeted Blast (${selectedKeys.length}/${combinedFriends.length} selected)`
                  : `Room Broadcast: ${currentRoomName} (${otherRoomPeersCount} live)`}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {combinedFriends.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAll}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  allSelected
                    ? 'bg-[#E50914] border-[#E50914] text-white'
                    : 'bg-[#141414] border-white/15 text-neutral-200 hover:border-[#E50914]'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{allSelected ? 'Deselect All' : 'Select All Friends'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAddFriend((v) => !v)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#141414] border border-white/15 hover:border-[#E50914] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#E50914]" />
              <span>Add Friend</span>
            </button>
          </div>
        </div>

        {showAddFriend && (
          <form onSubmit={handleAddFriend} className="flex flex-col sm:flex-row gap-2 pt-1">
            <input
              type="text"
              value={friendCallsignInput}
              onChange={(e) => setFriendCallsignInput(e.target.value.toUpperCase())}
              placeholder="Friend's Callsign (e.g. RAAJ)"
              maxLength={24}
              className="flex-1 min-h-[40px] rounded-xl bg-[#141414] border border-white/10 px-3.5 text-xs font-mono uppercase text-white focus:outline-none focus:border-[#E50914]"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[#E50914] text-white text-xs font-semibold"
            >
              Save Friend
            </button>
          </form>
        )}

        {combinedFriends.length === 0 ? (
          <p className="text-xs text-neutral-500">
            No friends added yet. Add a friend&apos;s callsign or open another tab as a second operator ({myCallsign} is online).
          </p>
        ) : (
          <div className="flex flex-wrap gap-2.5 pt-1">
            {combinedFriends.map((friend) => {
              const selected = selectedKeys.includes(friend.key);
              return (
                <div
                  key={friend.key}
                  onClick={() => toggleFriend(friend.key)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleFriend(friend.key);
                    }
                  }}
                  className={`min-h-[42px] px-3 py-1.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all select-none ${
                    selected
                      ? 'bg-[#E50914]/15 border-[#E50914] text-white shadow-[0_0_16px_rgba(229,9,20,0.25)]'
                      : 'bg-[#141414] border-white/10 text-neutral-300 hover:border-white/30'
                  }`}
                >
                  <span className="w-7 h-7 rounded-full bg-[#0A0A0A] border border-white/15 flex items-center justify-center text-[11px] font-bold font-mono text-white shrink-0">
                    {friend.callsign.slice(0, 2)}
                  </span>
                  <div className="text-left">
                    <span className="text-xs font-semibold font-mono block leading-tight">
                      {friend.callsign}
                    </span>
                    <span className="text-[10px] text-neutral-400 flex items-center gap-1 leading-tight">
                      {friend.isOnline && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                      <span>
                        {friend.inRoom ? 'In Room' : friend.isOnline ? 'Online' : 'Saved'}
                      </span>
                    </span>
                  </div>
                  {selected && <Check className="w-3.5 h-3.5 text-[#E50914] shrink-0" />}
                  {friend.savedId && (
                    <button
                      type="button"
                      onClick={(e) => void handleRemoveSavedFriend(friend.savedId!, friend.key, e)}
                      aria-label={`Remove ${friend.callsign}`}
                      className="text-neutral-500 hover:text-white ml-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs font-medium text-neutral-300">
            Invite friends straight into <span className="text-white font-semibold">{currentRoom.name}</span>:
          </span>
          <InviteActionsBar room={currentRoom} compact />
        </div>
      </div>

      {/* Custom Voice Recorder Drawer */}
      <AnimatePresence>
        {showRecorder && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleSaveCustomVoice}
            className="rounded-2xl bg-[#0A0A0A] border border-[#E50914]/60 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">
                Record Custom Voice (Max 15s)
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (isRecording) stopCustomRecording();
                  setShowRecorder(false);
                }}
                className="text-xs text-neutral-400 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => void startCustomRecording()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold flex items-center gap-2"
                >
                  <Mic className="w-4 h-4" />
                  <span>{recordedAudioUrl ? 'Re-record Clip' : 'Start Recording'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCustomRecording}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white text-[#0A0A0A] text-xs font-bold flex items-center gap-2"
                >
                  <Square className="w-4 h-4 fill-current text-[#E50914]" />
                  <span>Stop ({recSeconds}s / 15s)</span>
                </button>
              )}

              {recordedAudioUrl && !isRecording && (
                <button
                  type="button"
                  onClick={() =>
                    void playBlastAudio(
                      { isCustom: true, audioDataUrl: recordedAudioUrl, label: customLabel || 'Preview' },
                      volume,
                      false,
                    )
                  }
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#141414] border border-white/15 text-white text-xs font-semibold flex items-center gap-2"
                >
                  <Play className="w-4 h-4 text-[#E50914]" />
                  <span>Preview Recording</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-xs text-neutral-400 mb-1">Clip Label</label>
                <input
                  type="text"
                  required
                  maxLength={48}
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="e.g. Gym chalein?"
                  className="w-full min-h-[42px] rounded-xl bg-[#141414] border border-white/10 px-3.5 text-sm text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs text-neutral-400 mb-1">Emoji</label>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setCustomEmoji(em)}
                      className={`w-9 h-9 rounded-lg border text-base flex items-center justify-center transition-colors ${
                        customEmoji === em
                          ? 'bg-[#E50914]/20 border-[#E50914]'
                          : 'bg-[#141414] border-white/10'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {recError && <p className="text-xs text-[#E50914]">{recError}</p>}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!recordedAudioUrl || isRecording}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold disabled:opacity-50"
              >
                Save to My Custom Voices
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Blast Sent Confirmation */}
      <AnimatePresence>
        {blastNotice && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-xl bg-[#E50914]/15 border border-[#E50914] px-4 py-2.5 text-xs font-semibold text-white flex items-center gap-2"
          >
            <Send className="w-3.5 h-3.5 text-[#E50914]" />
            <span>{blastNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Preset Quick Voices Grid (1-Tap Send) */}
      <div>
        <h3 className="text-xs font-semibold tracking-wider uppercase text-neutral-400 mb-3">
          Quick Voices (Tap to Play &amp; Blast)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {QUICK_VOICE_PRESETS.map((preset: QuickVoicePreset) => {
            const pulsing = activePulseId === preset.id;
            return (
              <motion.button
                key={preset.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() =>
                  void fireBlast({
                    pulseId: preset.id,
                    presetId: preset.id,
                    label: preset.phrase,
                    emoji: preset.emoji,
                    isCustom: false,
                  })
                }
                className={`relative overflow-hidden text-left rounded-2xl p-4 bg-[#0A0A0A] border transition-all duration-150 group ${
                  preset.urgent
                    ? 'border-[#E50914]/70 hover:border-[#E50914] hover:shadow-[0_0_24px_rgba(229,9,20,0.35)]'
                    : 'border-white/10 hover:border-[#E50914] hover:shadow-[0_0_20px_rgba(229,9,20,0.22)]'
                }`}
              >
                {/* Flying Red Pulse Ring on Tap */}
                {pulsing && (
                  <motion.span
                    initial={{ opacity: 0.75, scale: 0.6 }}
                    animate={{ opacity: 0, scale: 2.2 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                    className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#E50914]"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xl" aria-hidden="true">
                    {preset.emoji}
                  </span>
                  <Send className="w-3.5 h-3.5 text-neutral-500 group-hover:text-[#E50914] transition-colors" />
                </div>
                <p className="mt-2.5 text-sm font-semibold text-white leading-snug">
                  {preset.phrase}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  {preset.translation}
                </p>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* My Custom Voices Grid */}
      {customVoices.length > 0 && (
        <div className="pt-2 border-t border-white/10">
          <h3 className="text-xs font-semibold tracking-wider uppercase text-neutral-400 mb-3">
            My Custom Voices (Saved Offline)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {customVoices.map((clip) => {
              const pulsing = activePulseId === clip.id;
              return (
                <div
                  key={clip.id}
                  onClick={() =>
                    void fireBlast({
                      pulseId: clip.id,
                      label: clip.label,
                      emoji: clip.emoji,
                      isCustom: true,
                      audioDataUrl: clip.audioDataUrl,
                    })
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void fireBlast({
                        pulseId: clip.id,
                        label: clip.label,
                        emoji: clip.emoji,
                        isCustom: true,
                        audioDataUrl: clip.audioDataUrl,
                      });
                    }
                  }}
                  className="relative overflow-hidden cursor-pointer rounded-2xl p-4 bg-[#0A0A0A] border border-white/12 hover:border-[#E50914] hover:shadow-[0_0_20px_rgba(229,9,20,0.22)] transition-all flex items-center justify-between gap-3 group"
                >
                  {pulsing && (
                    <motion.span
                      initial={{ opacity: 0.75, scale: 0.6 }}
                      animate={{ opacity: 0, scale: 2.2 }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#E50914]"
                    />
                  )}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xl shrink-0">{clip.emoji}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{clip.label}</p>
                      <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
                        {Math.round(clip.durationMs / 1000)}s custom clip
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => void handleDeleteCustomVoice(clip.id, e)}
                    aria-label={`Delete ${clip.label}`}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-neutral-500 hover:text-[#E50914] transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
