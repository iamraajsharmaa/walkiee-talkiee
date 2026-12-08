import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { MessageCircle, WifiOff } from 'lucide-react';
import { AboutSection } from './components/AboutSection';
import { AccountSection } from './components/AccountSection';
import { AdminSection } from './components/AdminSection';
import { ContactSection } from './components/ContactSection';
import { InstallModal } from './components/InstallModal';
import { Navbar } from './components/Navbar';
import { QuickVoiceBlast } from './components/QuickVoiceBlast';
import { RoomsSection } from './components/RoomsSection';
import { TimeCapsuleSection } from './components/TimeCapsuleSection';
import { TransceiverSection } from './components/TransceiverSection';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useWalkieSignaling } from './hooks/useWalkieSignaling';
import { playBlastAudio, requestPushNotificationPermission } from './lib/quickVoices';
import {
  auth,
  ensureAnonymousSession,
  fetchPrivateRoomByCodeFromFirestore,
  fetchPublicRoomsFromFirestore,
  saveProfileToFirestore,
  saveRoomToFirestore,
  signInWithGoogleAccount,
  signOutAccount,
  submitContactMessageToFirestore,
} from './lib/firebase';
import {
  getCachedProfile,
  getCachedRooms,
  getQueuedContactMessages,
  removeQueuedContactMessage,
  saveCachedProfile,
  saveCachedRooms,
} from './lib/offlineDb';
import {
  bumpDailyStreak,
  loadDailyStreak,
  loadSavedSkin,
  saveSkinPreference,
} from './lib/skinThemes';
import type { NavSection, OperatorProfile, WalkieRoom, WalkieSkin } from './types';

const DEFAULT_ROOMS: WalkieRoom[] = [
  {
    id: 'general',
    name: 'General Lounge',
    type: 'public',
    frequency: '144.390 MHz',
    code: 'PUBLIC',
    description: 'Open frequency for instant check-ins and live voice tests.',
    peerCount: 0,
    isDefault: true,
    isActive: true,
  },
  {
    id: 'gaming',
    name: 'Gaming Squad',
    type: 'public',
    frequency: '146.520 MHz',
    code: 'PUBLIC',
    description: 'Zero-lag tactical callouts for co-op lobbies and raids.',
    peerCount: 0,
    isDefault: true,
    isActive: true,
  },
  {
    id: 'chill',
    name: 'Chill Frequency',
    type: 'public',
    frequency: '145.500 MHz',
    code: 'PUBLIC',
    description: 'Late-night stories, casual banter, and ambient radio hangs.',
    peerCount: 0,
    isDefault: true,
    isActive: true,
  },
  {
    id: 'tech',
    name: 'Tech & Builders',
    type: 'public',
    frequency: '446.000 MHz',
    code: 'PUBLIC',
    description: 'Ship logs, hardware tinkering, and developer check-ins.',
    peerCount: 0,
    isDefault: true,
    isActive: true,
  },
];

const DEFAULT_PROFILE: OperatorProfile = {
  callsign: `OP-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
  displayName: 'Field Operator',
  preferredChannel: 'general',
  updatedAt: Date.now(),
};

export default function App() {
  const isOnline = useOnlineStatus();
  const {
    isInstalled,
    isIOS,
    showGuideModal,
    setShowGuideModal,
    triggerInstall,
  } = usePWAInstall();

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [anonymousDisabled, setAnonymousDisabled] = useState(false);

  const [profile, setProfile] = useState<OperatorProfile>(DEFAULT_PROFILE);
  const [rooms, setRooms] = useState<WalkieRoom[]>(DEFAULT_ROOMS);
  const [currentRoom, setCurrentRoom] = useState<WalkieRoom>(DEFAULT_ROOMS[0]);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isDnd, setIsDnd] = useState(false);
  const [skin, setSkin] = useState<WalkieSkin>(() => loadSavedSkin());
  const [dailyStreak, setDailyStreak] = useState<number>(() => loadDailyStreak().count);

  const [livePulse, setLivePulse] = useState({
    activeUsersCount: 1,
    activeRoomsCount: DEFAULT_ROOMS.length,
    totalInstalls: 0,
    totalVoiceClipsSent: 0,
  });

  // Hydrate offline profile & rooms from IndexedDB immediately
  useEffect(() => {
    let mounted = true;
    (async () => {
      const cachedProfile = await getCachedProfile();
      if (mounted && cachedProfile) {
        setProfile(cachedProfile);
      } else {
        await saveCachedProfile(DEFAULT_PROFILE);
      }

      const cachedRooms = await getCachedRooms();
      if (mounted && cachedRooms.length > 0) {
        setRooms(cachedRooms);
        const preferred = cachedRooms.find(
          (r) => r.id === (cachedProfile?.preferredChannel || 'general'),
        );
        if (preferred) setCurrentRoom(preferred);
      } else {
        await saveCachedRooms(DEFAULT_ROOMS);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Auth listener & Anonymous Auth boot
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    void ensureAnonymousSession().then(({ anonymousDisabled: disabled }) => {
      if (disabled) setAnonymousDisabled(true);
    });
    return unsubscribe;
  }, []);

  // Merge remote rooms cleanly
  const mergeRooms = useCallback((incoming: WalkieRoom[]) => {
    setRooms((prev) => {
      const map = new Map<string, WalkieRoom>();
      for (const r of prev) map.set(r.id, r);
      for (const r of incoming) {
        const existing = map.get(r.id);
        map.set(r.id, { ...existing, ...r });
      }
      const next = Array.from(map.values());
      void saveCachedRooms(next);
      return next;
    });
  }, []);

  const refreshRoomsFromServer = useCallback(async () => {
    if (!navigator.onLine) return;
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.rooms)) {
          mergeRooms(data.rooms);
        }
      }
    } catch {
      // Ignore offline error
    }
    if (auth.currentUser) {
      try {
        const fsRooms = await fetchPublicRoomsFromFirestore();
        if (fsRooms.length > 0) mergeRooms(fsRooms);
      } catch {
        // Ignore
      }
    }
  }, [mergeRooms]);

  useEffect(() => {
    if (isOnline) {
      void refreshRoomsFromServer();
      // Flush offline contact messages if any
      void (async () => {
        if (!auth.currentUser) return;
        const queued = await getQueuedContactMessages();
        for (const msg of queued) {
          try {
            await submitContactMessageToFirestore(msg);
            await removeQueuedContactMessage(msg.id);
          } catch {
            break;
          }
        }
      })();
    }
  }, [isOnline, refreshRoomsFromServer]);

  const handlePulseUpdate = useCallback(
    (payload: {
      activeUsersCount: number;
      activeRoomsCount: number;
      totalInstalls: number;
      totalVoiceClipsSent: number;
      publicRooms?: WalkieRoom[];
    }) => {
      setLivePulse({
        activeUsersCount: payload.activeUsersCount,
        activeRoomsCount: payload.activeRoomsCount,
        totalInstalls: payload.totalInstalls,
        totalVoiceClipsSent: payload.totalVoiceClipsSent,
      });
      if (payload.publicRooms && payload.publicRooms.length > 0) {
        mergeRooms(payload.publicRooms);
      }
    },
    [mergeRooms],
  );

  const {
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
  } = useWalkieSignaling({
    currentRoom,
    callsign: profile.callsign,
    volume,
    isMuted,
    isDnd,
    isOnline,
    onPulseUpdate: handlePulseUpdate,
  });

  // Listen for Service Worker notification click -> replay exact voice clip
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'PLAY_BLAST_VOICE' && event.data?.payload) {
        void playBlastAudio(event.data.payload, volume, isMuted || isDnd);
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handler);
    };
  }, [volume, isMuted, isDnd]);

  const navigateTo = useCallback((section: NavSection) => {
    setActiveSection(section);
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectRoom = useCallback((room: WalkieRoom) => {
    setCurrentRoom(room);
    setActiveSection('home');
    const el = document.getElementById('home');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleCreateRoom = useCallback(
    async (input: {
      name: string;
      type: 'public' | 'private';
      frequency: string;
      description: string;
    }): Promise<WalkieRoom | null> => {
      if (isOnline) {
        try {
          const res = await fetch('/api/rooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(input),
          });
          if (res.ok) {
            const data = await res.json();
            const created: WalkieRoom = data.room;
            mergeRooms([created]);
            if (auth.currentUser) {
              void saveRoomToFirestore(auth.currentUser, created).catch(() => {});
            }
            return created;
          }
        } catch {
          // Fall through to offline room creation
        }
      }

      const code =
        input.type === 'private'
          ? Math.random().toString(36).slice(2, 8).toUpperCase()
          : 'PUBLIC';
      const offlineRoom: WalkieRoom = {
        id: input.type === 'private' ? code : `room-${Date.now().toString(36)}`,
        name: input.name,
        type: input.type,
        frequency: input.frequency,
        code,
        description: input.description,
        peerCount: 0,
        isActive: true,
      };
      mergeRooms([offlineRoom]);
      return offlineRoom;
    },
    [isOnline, mergeRooms],
  );

  const handleJoinByCode = useCallback(
    async (code: string): Promise<{ room?: WalkieRoom; error?: string }> => {
      const normalized = code.trim().toUpperCase();
      const localMatch = rooms.find(
        (r) => r.type === 'private' && r.code.toUpperCase() === normalized,
      );
      if (localMatch) return { room: localMatch };

      if (!isOnline) {
        return { error: 'Cannot look up new private room codes while offline.' };
      }

      try {
        const res = await fetch(`/api/rooms/join/${encodeURIComponent(normalized)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.room) {
            mergeRooms([data.room]);
            return { room: data.room };
          }
        }
      } catch {
        // Check Firestore fallback
      }

      try {
        const fsRoom = await fetchPrivateRoomByCodeFromFirestore(normalized);
        if (fsRoom) {
          mergeRooms([fsRoom]);
          return { room: fsRoom };
        }
      } catch {
        // Ignore
      }

      return { error: 'No active private room matches that 6-digit code.' };
    },
    [rooms, isOnline, mergeRooms],
  );

  const handleSaveProfile = useCallback(async (next: OperatorProfile) => {
    setProfile(next);
    await saveCachedProfile(next);
    if (auth.currentUser && navigator.onLine) {
      try {
        await saveProfileToFirestore(auth.currentUser, next);
      } catch {
        // Ignore non-fatal sync error
      }
    }
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    try {
      const user = await signInWithGoogleAccount();
      setFirebaseUser(user);
      await saveProfileToFirestore(user, profile);
      void requestPushNotificationPermission();
    } catch {
      // Popup closed or blocked
    }
  }, [profile]);

  const handleSignOut = useCallback(async () => {
    await signOutAccount();
    setFirebaseUser(null);
  }, []);

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pb-20 md:pb-0">
      <Navbar
        activeSection={activeSection}
        onNavigate={navigateTo}
        isInstalled={isInstalled}
        onInstallClick={() => void triggerInstall()}
      />

      <main>
        <TransceiverSection
          rooms={rooms}
          currentRoom={currentRoom}
          onSelectRoom={setCurrentRoom}
          onNavigateRooms={() => navigateTo('rooms')}
          callsign={profile.callsign}
          volume={volume}
          onVolumeChange={(v) => {
            setVolume(v);
            if (v > 0 && isMuted) setIsMuted(false);
          }}
          isMuted={isMuted}
          onToggleMute={() => setIsMuted((m) => !m)}
          isDnd={isDnd}
          onToggleDnd={() => setIsDnd((d) => !d)}
          skin={skin}
          onSelectSkin={(nextSkin) => {
            setSkin(nextSkin);
            saveSkinPreference(nextSkin);
          }}
          dailyStreak={dailyStreak}
          isOnline={isOnline}
          wsConnected={wsConnected}
          roomPeers={roomPeers}
          isTransmitting={isTransmitting}
          receivingFrom={receivingFrom}
          micError={micError}
          queuedClips={queuedClips}
          waveformLevels={waveformLevels}
          myBattery={myBattery}
          liveCaption={liveCaption}
          activePoll={activePoll}
          activeSnap={activeSnap}
          hasReplayClip={Boolean(lastVoiceClipUrl)}
          onCastVote={castVote}
          onSendReactionSnap={sendReactionSnap}
          onReplayLastClip={replayLastClip}
          onStartPTT={() => {
            const nextStreak = bumpDailyStreak();
            setDailyStreak(nextStreak.count);
            void startPTT();
          }}
          onStopPTT={() => void stopPTT()}
          isInstalled={isInstalled}
          onInstallClick={() => {
            void triggerInstall();
            void requestPushNotificationPermission();
          }}
        />

        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pb-8 space-y-6">
          <QuickVoiceBlast
            myCallsign={profile.callsign}
            myClientId={clientId}
            onlineOperators={onlineOperators}
            volume={volume}
            isMuted={isMuted || isDnd}
            lastReceivedBlast={lastReceivedBlast}
            onSendBlast={async (payload) => {
              const nextStreak = bumpDailyStreak();
              setDailyStreak(nextStreak.count);
              await sendVoiceBlast(payload);
            }}
          />

          <TimeCapsuleSection
            currentRoomId={currentRoom.id}
            currentRoomName={currentRoom.name}
            volume={volume}
            isMuted={isMuted || isDnd}
            capsules={timeCapsules}
            onSendCapsule={sendTimeCapsule}
            onDeleteCapsule={removeTimeCapsule}
          />
        </div>

        <RoomsSection
          rooms={rooms}
          currentRoomId={currentRoom.id}
          onSelectRoom={handleSelectRoom}
          onCreateRoom={handleCreateRoom}
          onJoinByCode={handleJoinByCode}
          onCreatePoll={createPoll}
        />

        <AboutSection />

        <ContactSection isOnline={isOnline} />

        <AccountSection
          profile={profile}
          onSaveProfile={handleSaveProfile}
          rooms={rooms}
          queuedClips={queuedClips}
          onFlushQueue={flushOfflineClips}
          firebaseUser={firebaseUser}
          anonymousDisabled={anonymousDisabled}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onOpenAdmin={() => navigateTo('admin')}
        />

        <AdminSection
          firebaseUser={firebaseUser}
          onGoogleSignIn={handleGoogleSignIn}
          livePulse={livePulse}
          onRoomsMutated={refreshRoomsFromServer}
        />
      </main>

      <footer className="border-t border-white/10 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <span>Walkiee Talkiee · Instant Peer-to-Peer Walkie-Talkie</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => navigateTo('home')} className="hover:text-white transition-colors">
              Radio
            </button>
            <button type="button" onClick={() => navigateTo('rooms')} className="hover:text-white transition-colors">
              Rooms
            </button>
            <button type="button" onClick={() => navigateTo('about')} className="hover:text-white transition-colors">
              About
            </button>
            <button type="button" onClick={() => navigateTo('contact')} className="hover:text-white transition-colors">
              Contact
            </button>
          </div>
        </div>
      </footer>

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div className="fixed bottom-16 md:bottom-6 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#141414] border border-[#E50914] px-3.5 py-2 text-xs font-medium text-white shadow-xl">
          <WifiOff className="w-4 h-4 text-[#E50914]" />
          <span>Offline Mode — Cached rooms &amp; local PTT queue active</span>
        </div>
      )}

      {/* Floating WhatsApp Support Button */}
      <a
        href="https://wa.me/918595326853"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp support"
        className="fixed bottom-20 md:bottom-6 right-5 z-40 min-h-[48px] px-4 py-3 rounded-full bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold flex items-center gap-2 shadow-[0_8px_28px_rgba(229,9,20,0.45)] transition-transform hover:scale-105"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>

      <InstallModal
        open={showGuideModal}
        isIOS={isIOS}
        onClose={() => setShowGuideModal(false)}
      />
    </div>
  );
}
