import { useCallback, useEffect, useRef, useState } from 'react';
import { incrementGlobalStatInFirestore } from '../lib/firebase';
import {
  deleteTimeCapsuleOffline,
  getQueuedVoiceClips,
  getSavedTimeCapsules,
  queueVoiceClipOffline,
  removeQueuedVoiceClip,
  saveTimeCapsuleOffline,
} from '../lib/offlineDb';
import { triggerVoiceBlastPushNotification } from '../lib/quickVoices';
import {
  isRealtimeDbConfigured,
  publishBase64ClipToRtdb,
  publishBlastToRtdb,
  publishPollToRtdb,
  publishReactionSnapToRtdb,
  publishTimeCapsuleToRtdb,
  subscribeToRtdbBlasts,
  subscribeToRtdbCapsules,
  subscribeToRtdbClips,
  subscribeToRtdbPoll,
  subscribeToRtdbSnaps,
  votePollInRtdb,
} from '../lib/realtimeDb';
import { playPollEndedChime, playSquelchEnd, playSquelchStart } from '../lib/radioAudio';
import type {
  OnlineOperator,
  QueuedVoiceClip,
  ReactionSnap,
  RoomPeer,
  SquadPoll,
  TimeCapsuleClip,
  VoiceBlastEvent,
  WalkieRoom,
} from '../types';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface UseWalkieSignalingOptions {
  currentRoom: WalkieRoom;
  callsign: string;
  volume: number;
  isMuted: boolean;
  isDnd?: boolean;
  isOnline: boolean;
  onPulseUpdate?: (payload: {
    activeUsersCount: number;
    activeRoomsCount: number;
    totalInstalls: number;
    totalVoiceClipsSent: number;
    publicRooms?: WalkieRoom[];
    onlineOperators?: OnlineOperator[];
  }) => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useWalkieSignaling({
  currentRoom,
  callsign,
  volume,
  isMuted,
  isDnd = false,
  isOnline,
  onPulseUpdate,
}: UseWalkieSignalingOptions) {
  const [wsConnected, setWsConnected] = useState(false);
  const [clientId, setClientId] = useState<string>('');
  const [roomPeers, setRoomPeers] = useState<RoomPeer[]>([]);
  const [onlineOperators, setOnlineOperators] = useState<OnlineOperator[]>([]);
  const [lastReceivedBlast, setLastReceivedBlast] = useState<VoiceBlastEvent | null>(null);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [receivingFrom, setReceivingFrom] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [queuedClips, setQueuedClips] = useState<QueuedVoiceClip[]>([]);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(() => Array(24).fill(0.08));
  const [myBattery, setMyBattery] = useState<{ level: number; charging: boolean } | null>(null);
  const [liveCaption, setLiveCaption] = useState<{ speaker: string; text: string } | null>(null);
  const [timeCapsules, setTimeCapsules] = useState<TimeCapsuleClip[]>([]);
  const [activePoll, setActivePoll] = useState<SquadPoll | null>(null);
  const [activeSnap, setActiveSnap] = useState<ReactionSnap | null>(null);
  const [lastVoiceClipUrl, setLastVoiceClipUrl] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const captionTimeoutRef = useRef<number | null>(null);
  const snapTimeoutRef = useRef<number | null>(null);
  const chimedPollIdsRef = useRef<Set<string>>(new Set());
  const recordedChunksRef = useRef<Blob[]>([]);
  const pttStartTimeRef = useRef<number>(0);
  const isTransmittingRef = useRef(false);
  const clientIdRef = useRef<string>('');
  const selfRtdbIdRef = useRef<string>(`rtdb-${Math.random().toString(36).slice(2, 10)}`);

  const currentRoomRef = useRef(currentRoom);
  currentRoomRef.current = currentRoom;
  const callsignRef = useRef(callsign);
  callsignRef.current = callsign;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const isDndRef = useRef(isDnd);
  isDndRef.current = isDnd;
  const myBatteryRef = useRef(myBattery);
  myBatteryRef.current = myBattery;
  const onPulseUpdateRef = useRef(onPulseUpdate);
  onPulseUpdateRef.current = onPulseUpdate;

  const refreshQueue = useCallback(async () => {
    const items = await getQueuedVoiceClips();
    setQueuedClips(items);
  }, []);

  const refreshCapsules = useCallback(async () => {
    const saved = await getSavedTimeCapsules();
    setTimeCapsules(saved);
  }, []);

  useEffect(() => {
    void refreshQueue();
    void refreshCapsules();
  }, [refreshQueue, refreshCapsules]);

  // Real-Time Battery Status API listener
  useEffect(() => {
    const navWithBattery = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof navWithBattery.getBattery !== 'function') return;

    let batteryRef: BatteryManagerLike | null = null;
    let active = true;

    const syncBattery = () => {
      if (!batteryRef || !active) return;
      const level = Math.max(0, Math.min(100, Math.round(batteryRef.level * 100)));
      const charging = Boolean(batteryRef.charging);
      setMyBattery({ level, charging });
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'battery:update',
            batteryLevel: level,
            batteryCharging: charging,
          }),
        );
      }
    };

    navWithBattery
      .getBattery()
      .then((bat) => {
        if (!active) return;
        batteryRef = bat;
        syncBattery();
        bat.addEventListener('levelchange', syncBattery);
        bat.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => {
        // Battery API unavailable on this browser
      });

    return () => {
      active = false;
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', syncBattery);
        batteryRef.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  useEffect(() => {
    for (const audio of remoteAudiosRef.current.values()) {
      audio.volume = isMuted || isDnd ? 0 : volume;
      audio.muted = isMuted || isDnd;
    }
  }, [volume, isMuted, isDnd]);

  const cleanupPeerConnection = useCallback((peerId: string) => {
    const pc = peerConnectionsRef.current.get(peerId);
    if (pc) {
      pc.close();
      peerConnectionsRef.current.delete(peerId);
    }
    const audioEl = remoteAudiosRef.current.get(peerId);
    if (audioEl) {
      audioEl.pause();
      audioEl.srcObject = null;
      remoteAudiosRef.current.delete(peerId);
    }
  }, []);

  const ensureLocalMicStream = useCallback(async (): Promise<MediaStream | null> => {
    if (localStreamRef.current) {
      return localStreamRef.current;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      for (const track of stream.getAudioTracks()) {
        track.enabled = false;
      }
      localStreamRef.current = stream;

      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        const ctx = new Ctor();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
      }

      setMicError(null);
      return stream;
    } catch {
      setMicError('Microphone permission is required to transmit voice.');
      return null;
    }
  }, []);

  const createPeerConnection = useCallback(
    async (targetPeerId: string, initiator: boolean) => {
      if (peerConnectionsRef.current.has(targetPeerId)) {
        return peerConnectionsRef.current.get(targetPeerId)!;
      }
      const pc = new RTCPeerConnection(ICE_SERVERS);
      peerConnectionsRef.current.set(targetPeerId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'webrtc:signal',
              targetPeerId,
              signal: { candidate: event.candidate },
            }),
          );
        }
      };

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (!remoteStream) return;
        let audio = remoteAudiosRef.current.get(targetPeerId);
        if (!audio) {
          audio = new Audio();
          audio.autoplay = true;
          remoteAudiosRef.current.set(targetPeerId, audio);
        }
        audio.srcObject = remoteStream;
        audio.volume = isMutedRef.current || isDndRef.current ? 0 : volumeRef.current;
        audio.muted = isMutedRef.current || isDndRef.current;
        void audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          cleanupPeerConnection(targetPeerId);
        }
      };

      if (initiator) {
        try {
          const offer = await pc.createOffer({ offerToReceiveAudio: true });
          await pc.setLocalDescription(offer);
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'webrtc:signal',
                targetPeerId,
                signal: { sdp: pc.localDescription },
              }),
            );
          }
        } catch {
          // Ignore negotiation error
        }
      }

      return pc;
    },
    [cleanupPeerConnection],
  );

  const flushOfflineClips = useCallback(async () => {
    if (!navigator.onLine || wsRef.current?.readyState !== WebSocket.OPEN) return;
    const queued = await getQueuedVoiceClips();
    if (queued.length === 0) return;

    let flushedCount = 0;
    for (const clip of queued) {
      if (wsRef.current?.readyState !== WebSocket.OPEN) break;
      wsRef.current.send(
        JSON.stringify({
          type: 'room:voice-relay',
          roomId: clip.roomId,
          audioDataUrl: clip.audioDataUrl,
        }),
      );
      await removeQueuedVoiceClip(clip.id);
      flushedCount += 1;
    }

    if (flushedCount > 0) {
      try {
        await fetch('/api/metrics/voice-clip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ count: flushedCount }),
        });
      } catch {
        // Ignore
      }
      await incrementGlobalStatInFirestore('totalVoiceClipsSent', flushedCount);
      await refreshQueue();
    }
  }, [refreshQueue]);

  useEffect(() => {
    if (!isOnline) {
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        setWsConnected(true);
        const r = currentRoomRef.current;
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: r.id,
            roomName: r.name,
            roomType: r.type,
            frequency: r.frequency,
            code: r.code,
            callsign: callsignRef.current,
            batteryLevel: myBatteryRef.current?.level,
            batteryCharging: myBatteryRef.current?.charging,
          }),
        );
        void flushOfflineClips();
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'session:init') {
            clientIdRef.current = msg.clientId;
            setClientId(msg.clientId);
            if (Array.isArray(msg.onlineOperators)) {
              setOnlineOperators(msg.onlineOperators);
            }
            onPulseUpdateRef.current?.({
              activeUsersCount: msg.activeUsersCount,
              activeRoomsCount: msg.activeRoomsCount,
              totalInstalls: msg.totalInstalls,
              totalVoiceClipsSent: msg.totalVoiceClipsSent,
              publicRooms: msg.publicRooms,
              onlineOperators: msg.onlineOperators,
            });
          } else if (msg.type === 'pulse:update') {
            if (Array.isArray(msg.onlineOperators)) {
              setOnlineOperators(msg.onlineOperators);
            }
            onPulseUpdateRef.current?.({
              activeUsersCount: msg.activeUsersCount,
              activeRoomsCount: msg.activeRoomsCount,
              totalInstalls: msg.totalInstalls,
              totalVoiceClipsSent: msg.totalVoiceClipsSent,
              publicRooms: msg.publicRooms,
              onlineOperators: msg.onlineOperators,
            });
          } else if (msg.type === 'room:state') {
            if (msg.roomId === currentRoomRef.current.id && Array.isArray(msg.peers)) {
              setRoomPeers(msg.peers);
              const talking = msg.peers.find(
                (p: RoomPeer) => p.isTalking && p.id !== clientIdRef.current,
              );
              setReceivingFrom(talking ? talking.callsign : null);
            }
          } else if (msg.type === 'peer:joined') {
            if (msg.roomId === currentRoomRef.current.id && msg.peerId) {
              await createPeerConnection(msg.peerId, true);
            }
          } else if (msg.type === 'peer:left') {
            if (msg.peerId) {
              cleanupPeerConnection(msg.peerId);
            }
          } else if (msg.type === 'webrtc:signal') {
            const pc = await createPeerConnection(msg.fromPeerId, false);
            if (msg.signal?.sdp) {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.signal.sdp));
              if (msg.signal.sdp.type === 'offer') {
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                ws.send(
                  JSON.stringify({
                    type: 'webrtc:signal',
                    targetPeerId: msg.fromPeerId,
                    signal: { sdp: pc.localDescription },
                  }),
                );
              }
            } else if (msg.signal?.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(msg.signal.candidate));
            }
          } else if (msg.type === 'room:voice-relay') {
            if (
              msg.roomId === currentRoomRef.current.id &&
              typeof msg.audioDataUrl === 'string'
            ) {
              setLastVoiceClipUrl(msg.audioDataUrl);
              if (!isMutedRef.current && !isDndRef.current) {
                setReceivingFrom(msg.fromCallsign || 'Operator');
                const audio = new Audio(msg.audioDataUrl);
                audio.volume = volumeRef.current;
                audio.onended = () => setReceivingFrom(null);
                void audio.play().catch(() => setReceivingFrom(null));
              }
            }
          } else if (msg.type === 'voice:blast') {
            const blast: VoiceBlastEvent = {
              blastId: String(msg.blastId || Date.now()),
              fromPeerId: msg.fromPeerId,
              senderCallsign: String(msg.senderCallsign || 'Friend'),
              presetId: msg.presetId,
              label: String(msg.label || 'Quick Voice'),
              emoji: String(msg.emoji || '🎙️'),
              isCustom: Boolean(msg.isCustom),
              audioDataUrl: msg.audioDataUrl,
              sentAt: Number(msg.sentAt || Date.now()),
            };
            setLastReceivedBlast(blast);
            if (!isDndRef.current) {
              void triggerVoiceBlastPushNotification(
                blast,
                volumeRef.current,
                isMutedRef.current || isDndRef.current,
              );
            }
          } else if (msg.type === 'room:caption') {
            if (msg.roomId === currentRoomRef.current.id && typeof msg.text === 'string' && msg.text.trim()) {
              setLiveCaption({
                speaker: String(msg.fromCallsign || 'Friend'),
                text: msg.text.trim(),
              });
              if (captionTimeoutRef.current) window.clearTimeout(captionTimeoutRef.current);
              captionTimeoutRef.current = window.setTimeout(() => {
                setLiveCaption(null);
              }, 5000);
            }
          } else if (msg.type === 'room:capsule' && msg.capsule) {
            const incoming = msg.capsule as TimeCapsuleClip;
            await saveTimeCapsuleOffline(incoming);
            await refreshCapsules();
          } else if (msg.type === 'room:poll' && msg.roomId === currentRoomRef.current.id && msg.poll) {
            const incomingPoll = msg.poll as SquadPoll;
            setActivePoll(incomingPoll);
            if (
              incomingPoll.ended &&
              !chimedPollIdsRef.current.has(incomingPoll.id) &&
              !isMutedRef.current &&
              !isDndRef.current
            ) {
              chimedPollIdsRef.current.add(incomingPoll.id);
              playPollEndedChime(volumeRef.current);
            }
          } else if (msg.type === 'room:snap' && msg.snap) {
            const snap = msg.snap as ReactionSnap;
            if (snap.roomId === currentRoomRef.current.id) {
              setActiveSnap(snap);
              if (snapTimeoutRef.current) window.clearTimeout(snapTimeoutRef.current);
              const ttl = Math.max(500, snap.expiresAt - Date.now());
              snapTimeoutRef.current = window.setTimeout(() => {
                setActiveSnap(null);
              }, ttl);
            }
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!cancelled && navigator.onLine) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
      for (const peerId of Array.from(peerConnectionsRef.current.keys())) {
        cleanupPeerConnection(peerId);
      }
    };
  }, [isOnline, createPeerConnection, cleanupPeerConnection, flushOfflineClips]);

  // Reset room-scoped poll/snap on room switch & join
  useEffect(() => {
    setActivePoll(null);
    setActiveSnap(null);
    for (const peerId of Array.from(peerConnectionsRef.current.keys())) {
      cleanupPeerConnection(peerId);
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'room:join',
          roomId: currentRoom.id,
          roomName: currentRoom.name,
          roomType: currentRoom.type,
          frequency: currentRoom.frequency,
          code: currentRoom.code,
          callsign: callsignRef.current,
          batteryLevel: myBatteryRef.current?.level,
          batteryCharging: myBatteryRef.current?.charging,
        }),
      );
    }
  }, [currentRoom.id, currentRoom.name, currentRoom.type, currentRoom.frequency, currentRoom.code, cleanupPeerConnection]);

  // Countdown watcher for activePoll so celebratory chime triggers cleanly at poll end
  useEffect(() => {
    if (!activePoll || activePoll.ended) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= activePoll.endsAt) {
        setActivePoll((prev) => (prev ? { ...prev, ended: true } : prev));
        if (!chimedPollIdsRef.current.has(activePoll.id) && !isMutedRef.current && !isDndRef.current) {
          chimedPollIdsRef.current.add(activePoll.id);
          playPollEndedChime(volumeRef.current);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activePoll]);

  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'profile:update',
          callsign,
        }),
      );
    }
  }, [callsign]);

  // Subscribe to Firebase Realtime Database compressed Base64 voice clips (60s auto-TTL),
  // scheduled Time Capsules (exempt from 60s purge), Live Polls, and 10s Reaction Snaps
  useEffect(() => {
    if (!isOnline || !isRealtimeDbConfigured()) return;
    const unsubscribeClips = subscribeToRtdbClips(
      currentRoom.id,
      selfRtdbIdRef.current,
      (clip) => {
        setLastVoiceClipUrl(clip.audioBase64);
        if (wsRef.current?.readyState === WebSocket.OPEN) return;
        if (isDndRef.current || isMutedRef.current) return;
        setReceivingFrom(clip.callsign || 'Operator');
        const audio = new Audio(clip.audioBase64);
        audio.volume = volumeRef.current;
        audio.onended = () => setReceivingFrom(null);
        void audio.play().catch(() => setReceivingFrom(null));
      },
    );

    const unsubscribeCapsules = subscribeToRtdbCapsules(currentRoom.id, (capsule) => {
      void saveTimeCapsuleOffline(capsule).then(() => refreshCapsules());
    });

    const unsubscribeSnaps = subscribeToRtdbSnaps(
      currentRoom.id,
      selfRtdbIdRef.current,
      (snap) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;
        setActiveSnap(snap);
        if (snapTimeoutRef.current) window.clearTimeout(snapTimeoutRef.current);
        const ttl = Math.max(500, snap.expiresAt - Date.now());
        snapTimeoutRef.current = window.setTimeout(() => {
          setActiveSnap(null);
        }, ttl);
      },
    );

    const unsubscribePoll = subscribeToRtdbPoll(currentRoom.id, (rtdbPoll) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) return;
      if (!rtdbPoll) {
        setActivePoll(null);
        return;
      }
      const ended = Date.now() >= rtdbPoll.endsAt;
      setActivePoll((prev) => ({
        ...rtdbPoll,
        myVote: prev?.id === rtdbPoll.id ? prev.myVote : undefined,
        ended,
      }));
    });

    const unsubscribeBlasts = subscribeToRtdbBlasts(
      currentRoom.id,
      selfRtdbIdRef.current,
      (rtdbBlast) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;
        const blast: VoiceBlastEvent = {
          blastId: rtdbBlast.blastId,
          fromPeerId: rtdbBlast.senderId,
          senderCallsign: rtdbBlast.senderCallsign,
          presetId: rtdbBlast.presetId,
          label: rtdbBlast.label,
          emoji: rtdbBlast.emoji,
          isCustom: rtdbBlast.isCustom,
          audioDataUrl: rtdbBlast.audioDataUrl,
          sentAt: rtdbBlast.sentAt,
        };
        setLastReceivedBlast(blast);
        if (!isDndRef.current) {
          void triggerVoiceBlastPushNotification(
            blast,
            volumeRef.current,
            isMutedRef.current || isDndRef.current,
          );
        }
      },
    );

    return () => {
      unsubscribeClips();
      unsubscribeCapsules();
      unsubscribeSnaps();
      unsubscribePoll();
      unsubscribeBlasts();
    };
  }, [currentRoom.id, isOnline, refreshCapsules]);

  useEffect(() => {
    const tick = () => {
      if (isTransmitting && analyserRef.current) {
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const bars: number[] = [];
        for (let i = 0; i < 24; i++) {
          const val = data[i % data.length] / 255;
          bars.push(Math.max(0.14, Math.min(1, val * 1.35 + 0.08)));
        }
        setWaveformLevels(bars);
      } else if (receivingFrom) {
        const bars = Array.from({ length: 24 }, (_, idx) => {
          const wave = Math.abs(Math.sin(Date.now() / 110 + idx * 0.6));
          return Math.max(0.16, wave * 0.85);
        });
        setWaveformLevels(bars);
      } else {
        setWaveformLevels((prev) => prev.map((v) => Math.max(0.08, v * 0.72)));
      }
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isTransmitting, receivingFrom]);

  const sendVoiceBlast = useCallback(
    async (payload: {
      targetPeerIds: string[];
      targetCallsigns: string[];
      broadcastRoom?: boolean;
      presetId?: string;
      label: string;
      emoji: string;
      isCustom: boolean;
      audioDataUrl?: string;
    }) => {
      const broadcastRoom =
        payload.broadcastRoom ??
        (payload.targetPeerIds.length === 0 && payload.targetCallsigns.length === 0);

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'voice:blast',
            ...payload,
            broadcastRoom,
          }),
        );
      } else if (navigator.onLine) {
        try {
          await fetch('/api/metrics/voice-clip', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ count: 1 }),
          });
        } catch {
          // Ignore
        }
      }

      if (isRealtimeDbConfigured() && navigator.onLine) {
        void publishBlastToRtdb(currentRoomRef.current.id, {
          blastId: `blast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderId: selfRtdbIdRef.current,
          senderCallsign: callsignRef.current,
          presetId: payload.presetId,
          label: payload.label,
          emoji: payload.emoji,
          isCustom: payload.isCustom,
          audioDataUrl: payload.audioDataUrl,
          sentAt: Date.now(),
        });
      }

      await incrementGlobalStatInFirestore('totalVoiceClipsSent', 1);
    },
    [],
  );

  const startPTT = useCallback(async () => {
    if (isTransmittingRef.current) return;
    isTransmittingRef.current = true;
    setIsTransmitting(true);
    pttStartTimeRef.current = Date.now();

    if (!isMutedRef.current) {
      playSquelchStart(volumeRef.current);
    }

    const stream = await ensureLocalMicStream();
    if (!isTransmittingRef.current) return;

    if (stream) {
      for (const track of stream.getAudioTracks()) {
        track.enabled = true;
      }
      for (const [peerId, pc] of peerConnectionsRef.current.entries()) {
        const senders = pc.getSenders();
        let addedTrack = false;
        for (const track of stream.getAudioTracks()) {
          if (!senders.some((s) => s.track === track)) {
            pc.addTrack(track, stream);
            addedTrack = true;
          }
        }
        if (addedTrack && wsRef.current?.readyState === WebSocket.OPEN) {
          try {
            const offer = await pc.createOffer({ offerToReceiveAudio: true });
            await pc.setLocalDescription(offer);
            wsRef.current.send(
              JSON.stringify({
                type: 'webrtc:signal',
                targetPeerId: peerId,
                signal: { sdp: pc.localDescription },
              }),
            );
          } catch {
            // Non-fatal; Base64 room relay handles fallback
          }
        }
      }

      try {
        recordedChunksRef.current = [];
        let recorder: MediaRecorder;
        try {
          const recorderOptions: MediaRecorderOptions =
            typeof MediaRecorder.isTypeSupported === 'function' &&
            MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
              ? { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 16000 }
              : { audioBitsPerSecond: 16000 };
          recorder = new MediaRecorder(stream, recorderOptions);
        } catch {
          recorder = new MediaRecorder(stream);
        }
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.start(100);
        mediaRecorderRef.current = recorder;
      } catch {
        mediaRecorderRef.current = null;
      }
    }

    // Optional live SpeechRecognition captions while holding PTT
    try {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (RecCtor) {
        const rec = new RecCtor();
        rec.lang = 'en-IN';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let latest = '';
          let isFinal = false;
          for (let i = 0; i < ev.results.length; i++) {
            const res = ev.results[i];
            latest = `${latest} ${res[0]?.transcript || ''}`.trim();
            if (res.isFinal) isFinal = true;
          }
          if (latest) {
            setLiveCaption({ speaker: callsignRef.current, text: latest });
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({
                  type: 'ptt:caption',
                  text: latest,
                  isFinal,
                }),
              );
            }
          }
        };
        rec.onerror = () => {};
        rec.start();
        speechRecRef.current = rec;
      }
    } catch {
      speechRecRef.current = null;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'ptt:start' }));
    }
  }, [ensureLocalMicStream]);

  const stopPTT = useCallback(async () => {
    if (!isTransmittingRef.current) return;
    isTransmittingRef.current = false;
    setIsTransmitting(false);

    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore stop error
      }
      speechRecRef.current = null;
    }
    if (captionTimeoutRef.current) window.clearTimeout(captionTimeoutRef.current);
    captionTimeoutRef.current = window.setTimeout(() => {
      setLiveCaption(null);
    }, 5000);

    if (!isMutedRef.current) {
      playSquelchEnd(volumeRef.current);
    }

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = false;
      }
    }

    const durationMs = Math.max(200, Date.now() - pttStartTimeRef.current);
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;

    const finalizeClip = (blob: Blob | null) => {
      if (!blob || blob.size < 200) {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'ptt:stop', incrementClip: true }));
          void incrementGlobalStatInFirestore('totalVoiceClipsSent', 1);
        }
        return;
      }

      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        setLastVoiceClipUrl(dataUrl);

        const hasLiveTransport =
          wsRef.current?.readyState === WebSocket.OPEN || isRealtimeDbConfigured();

        if (!navigator.onLine || !hasLiveTransport) {
          await queueVoiceClipOffline({
            id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            roomId: currentRoomRef.current.id,
            roomName: currentRoomRef.current.name,
            callsign: callsignRef.current,
            audioDataUrl: dataUrl,
            durationMs,
            createdAt: Date.now(),
          });
          await refreshQueue();
        } else {
          if (isRealtimeDbConfigured()) {
            void publishBase64ClipToRtdb(
              currentRoomRef.current.id,
              selfRtdbIdRef.current,
              callsignRef.current,
              dataUrl,
            );
          }
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'room:voice-relay',
                roomId: currentRoomRef.current.id,
                audioDataUrl: dataUrl,
              }),
            );
            wsRef.current.send(JSON.stringify({ type: 'ptt:stop', incrementClip: true }));
          }
          void incrementGlobalStatInFirestore('totalVoiceClipsSent', 1);
        }
      };
      reader.readAsDataURL(blob);
    };

    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        finalizeClip(blob);
      };
      recorder.stop();
    } else {
      finalizeClip(null);
    }
  }, [refreshQueue]);

  const sendTimeCapsule = useCallback(
    async (payload: { label: string; unlockAt: number; audioDataUrl: string }) => {
      const capsule: TimeCapsuleClip = {
        id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        roomId: currentRoomRef.current.id,
        senderCallsign: callsignRef.current,
        label: payload.label.trim() || 'Voice Time Capsule',
        audioDataUrl: payload.audioDataUrl,
        createdAt: Date.now(),
        unlockAt: payload.unlockAt,
      };
      await saveTimeCapsuleOffline(capsule);
      await refreshCapsules();

      if (navigator.onLine) {
        if (isRealtimeDbConfigured()) {
          void publishTimeCapsuleToRtdb(capsule);
        }
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'capsule:create',
              ...capsule,
            }),
          );
        }
        void incrementGlobalStatInFirestore('totalVoiceClipsSent', 1);
      }
    },
    [refreshCapsules],
  );

  const removeTimeCapsule = useCallback(
    async (id: string) => {
      await deleteTimeCapsuleOffline(id);
      await refreshCapsules();
    },
    [refreshCapsules],
  );

  const createPoll = useCallback(
    async (input: { question: string; optionA: string; optionB: string; durationMs?: number }) => {
      const durationMs = input.durationMs ?? 45_000;
      const now = Date.now();
      const poll: SquadPoll = {
        id: `poll-${now}-${Math.random().toString(36).slice(2, 6)}`,
        roomId: currentRoomRef.current.id,
        creatorCallsign: callsignRef.current,
        question: input.question.trim().slice(0, 80),
        optionA: input.optionA.trim().slice(0, 32),
        optionB: input.optionB.trim().slice(0, 32),
        votesA: 0,
        votesB: 0,
        createdAt: now,
        endsAt: now + durationMs,
        ended: false,
      };
      setActivePoll(poll);

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'poll:create',
            id: poll.id,
            question: poll.question,
            optionA: poll.optionA,
            optionB: poll.optionB,
            durationMs,
          }),
        );
      }
      if (isRealtimeDbConfigured()) {
        void publishPollToRtdb(poll);
      }
    },
    [],
  );

  const castVote = useCallback(
    async (choice: 'A' | 'B') => {
      if (!activePoll || activePoll.ended || Date.now() >= activePoll.endsAt) return;
      const pollId = activePoll.id;

      // Optimistic local update
      setActivePoll((prev) => {
        if (!prev || prev.id !== pollId) return prev;
        let nextA = prev.votesA;
        let nextB = prev.votesB;
        if (prev.myVote === 'A') nextA = Math.max(0, nextA - 1);
        if (prev.myVote === 'B') nextB = Math.max(0, nextB - 1);
        if (choice === 'A') nextA += 1;
        else nextB += 1;
        return { ...prev, votesA: nextA, votesB: nextB, myVote: choice };
      });

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'poll:vote',
            pollId,
            choice,
          }),
        );
      } else if (isRealtimeDbConfigured()) {
        void votePollInRtdb(currentRoomRef.current.id, pollId, choice);
      }
    },
    [activePoll],
  );

  const sendReactionSnap = useCallback(async (imageDataUrl: string) => {
    const now = Date.now();
    const snap: ReactionSnap = {
      id: `snap-${now}-${Math.random().toString(36).slice(2, 6)}`,
      roomId: currentRoomRef.current.id,
      senderCallsign: callsignRef.current,
      imageDataUrl,
      createdAt: now,
      expiresAt: now + 10_000,
    };

    // Preview briefly on sender LCD for confirmation, auto-clears after 10s
    setActiveSnap(snap);
    if (snapTimeoutRef.current) window.clearTimeout(snapTimeoutRef.current);
    snapTimeoutRef.current = window.setTimeout(() => {
      setActiveSnap(null);
    }, 10_000);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'room:snap',
          id: snap.id,
          imageDataUrl,
        }),
      );
    }
    if (isRealtimeDbConfigured()) {
      void publishReactionSnapToRtdb({
        ...snap,
        senderId: selfRtdbIdRef.current,
      });
    }
  }, []);

  const replayLastClip = useCallback(() => {
    if (!lastVoiceClipUrl || isMutedRef.current || isDndRef.current) return;
    setReceivingFrom('Replay');
    const audio = new Audio(lastVoiceClipUrl);
    audio.volume = volumeRef.current;
    audio.onended = () => setReceivingFrom(null);
    void audio.play().catch(() => setReceivingFrom(null));
  }, [lastVoiceClipUrl]);

  return {
    wsConnected,
    clientId,
    roomPeers,
    onlineOperators,
    lastReceivedBlast,
    isTransmitting,
    receivingFrom,
    micError,
    queuedClips,
    waveformLevels,
    myBattery,
    liveCaption,
    timeCapsules,
    activePoll,
    activeSnap,
    lastVoiceClipUrl,
    startPTT,
    stopPTT,
    sendVoiceBlast,
    sendTimeCapsule,
    removeTimeCapsule,
    createPoll,
    castVote,
    sendReactionSnap,
    replayLastClip,
    flushOfflineClips,
  };
}
