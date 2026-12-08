import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Download,
  Edit3,
  Lock,
  MicOff,
  Radio,
  RefreshCw,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { fetchGlobalStatsFromFirestore } from '../lib/firebase';
import type { AdminMetrics, WalkieRoom } from '../types';

interface AdminSectionProps {
  firebaseUser: User | null;
  onGoogleSignIn: () => Promise<void>;
  livePulse: {
    activeUsersCount: number;
    activeRoomsCount: number;
    totalInstalls: number;
    totalVoiceClipsSent: number;
  };
  onRoomsMutated: () => Promise<void>;
}

export const AdminSection: React.FC<AdminSectionProps> = ({
  firebaseUser,
  onGoogleSignIn,
  livePulse,
  onRoomsMutated,
}) => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [pinConfigured, setPinConfigured] = useState<boolean | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [firestoreTotals, setFirestoreTotals] = useState<{
    totalInstalls: number;
    totalVoiceClipsSent: number;
  } | null>(null);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const isGoogleAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === 'rajsharma76116@gmail.com';

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((data) => {
        if (active) setPinConfigured(Boolean(data.pinConfigured));
      })
      .catch(() => {
        if (active) setPinConfigured(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadMetrics = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/metrics', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (res.ok) {
        const data: AdminMetrics = await res.json();
        setMetrics(data);
      }
    } catch {
      // Ignore offline fetch
    }
    if (isGoogleAdmin) {
      try {
        const fsStats = await fetchGlobalStatsFromFirestore();
        if (fsStats) setFirestoreTotals(fsStats);
      } catch {
        // Ignore
      }
    }
  }, [adminToken, isGoogleAdmin]);

  useEffect(() => {
    if (adminToken) {
      void loadMetrics();
    }
  }, [adminToken, loadMetrics, livePulse.activeUsersCount, livePulse.activeRoomsCount, livePulse.totalInstalls, livePulse.totalVoiceClipsSent]);

  const handlePinAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const cleaned = pinInput.trim();
    if (cleaned.length < 4) {
      setAuthError('PIN must be at least 4 characters.');
      return;
    }

    setAuthLoading(true);
    try {
      const endpoint = pinConfigured === false ? '/api/admin/claim-pin' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
      } else if (data.token) {
        setAdminToken(data.token);
        setPinConfigured(true);
        setPinInput('');
      }
    } catch {
      setAuthError('Could not reach authentication server.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRenameRoom = async (room: WalkieRoom) => {
    if (!adminToken || editingName.trim().length < 2) return;
    const res = await fetch(`/api/admin/rooms/${encodeURIComponent(room.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ name: editingName.trim() }),
    });
    if (res.ok) {
      setEditingRoomId(null);
      setActionNotice(`Renamed channel to "${editingName.trim()}".`);
      await loadMetrics();
      await onRoomsMutated();
      setTimeout(() => setActionNotice(null), 2500);
    }
  };

  const handleClearInactive = async () => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/rooms/inactive', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      setActionNotice(`Cleared ${data.cleared} inactive custom room(s).`);
      await loadMetrics();
      await onRoomsMutated();
      setTimeout(() => setActionNotice(null), 2500);
    }
  };

  const installsCount = Math.max(
    metrics?.realAppInstallsCount ?? livePulse.totalInstalls,
    firestoreTotals?.totalInstalls ?? 0,
  );
  const clipsCount = Math.max(
    metrics?.totalVoiceClipsSentCount ?? livePulse.totalVoiceClipsSent,
    firestoreTotals?.totalVoiceClipsSent ?? 0,
  );

  return (
    <section id="admin" className="py-12 md:py-16 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Admin Analytics Console
            </h2>
            <p className="mt-1.5 text-sm text-neutral-400">
              Aggregate numeric telemetry and room management only. Customer voice audio is strictly inaccessible.
            </p>
          </div>
          {adminToken && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void loadMetrics()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#141414] border border-white/10 hover:border-[#E50914] text-xs font-semibold text-white flex items-center gap-2 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminToken(null);
                  setMetrics(null);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#141414] border border-white/10 hover:border-[#E50914] text-xs font-semibold text-neutral-300 transition-colors"
              >
                Lock Console
              </button>
            </div>
          )}
        </div>

        {!adminToken ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            className="mt-8 max-w-md rounded-2xl bg-[#141414] border border-white/12 p-6 space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0A0A0A] border border-[#E50914]/50 flex items-center justify-center">
                <Lock className="w-5 h-5 text-[#E50914]" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  {pinConfigured === false ? 'Set First-Run Admin PIN' : 'Admin PIN Required'}
                </h3>
                <p className="text-xs text-neutral-400">
                  {pinConfigured === false
                    ? 'Create your Admin PIN (4–16 chars) to secure this dashboard.'
                    : 'Enter your server-verified Admin PIN to view live counts.'}
                </p>
              </div>
            </div>

            <form onSubmit={handlePinAuth} className="space-y-4">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder={pinConfigured === false ? 'Choose Admin PIN' : 'Enter Admin PIN'}
                maxLength={16}
                className="w-full min-h-[44px] rounded-xl bg-[#0A0A0A] border border-white/10 px-4 text-sm font-mono text-white focus:outline-none focus:border-[#E50914]"
              />
              {authError && <p className="text-xs text-[#E50914]">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {authLoading
                  ? 'Verifying...'
                  : pinConfigured === false
                  ? 'Claim Admin PIN'
                  : 'Unlock Admin Panel'}
              </button>
            </form>

            {!isGoogleAdmin && (
              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-neutral-400">
                <span>Cloud Firestore Admin Sync</span>
                <button
                  type="button"
                  onClick={() => void onGoogleSignIn()}
                  className="text-white hover:text-[#E50914] font-semibold transition-colors"
                >
                  Verify Google Admin
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          <div className="mt-8 space-y-8">
            {/* 4 Real-Time Numeric Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="rounded-2xl bg-[#141414] border border-white/10 p-5">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
                  <span>Active Users Count</span>
                  <Users className="w-4 h-4 text-[#E50914]" />
                </div>
                <p className="mt-3 font-display text-4xl font-bold text-white tabular-nums">
                  {metrics?.activeUsersCount ?? livePulse.activeUsersCount}
                </p>
                <p className="mt-1 text-xs text-neutral-500">Live connected operators</p>
              </div>

              <div className="rounded-2xl bg-[#141414] border border-white/10 p-5">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
                  <span>Real App Installs Count</span>
                  <Download className="w-4 h-4 text-[#E50914]" />
                </div>
                <p className="mt-3 font-display text-4xl font-bold text-white tabular-nums">
                  {installsCount}
                </p>
                <p className="mt-1 text-xs text-neutral-500">Tracked via appinstalled event</p>
              </div>

              <div className="rounded-2xl bg-[#141414] border border-white/10 p-5">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
                  <span>Active Rooms Count</span>
                  <Radio className="w-4 h-4 text-[#E50914]" />
                </div>
                <p className="mt-3 font-display text-4xl font-bold text-white tabular-nums">
                  {metrics?.activeRoomsCount ?? livePulse.activeRoomsCount}
                </p>
                <p className="mt-1 text-xs text-neutral-500">Open walkie-talkie channels</p>
              </div>

              <div className="rounded-2xl bg-[#141414] border border-white/10 p-5">
                <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
                  <span>Total Voice Clips Sent</span>
                  <Activity className="w-4 h-4 text-[#E50914]" />
                </div>
                <p className="mt-3 font-display text-4xl font-bold text-white tabular-nums">
                  {clipsCount}
                </p>
                <p className="mt-1 text-xs text-neutral-500 flex items-center gap-1">
                  <MicOff className="w-3 h-3 text-[#E50914]" />
                  Numeric counter only · zero audio
                </p>
              </div>
            </div>

            {/* Room Management Table */}
            <div className="rounded-2xl bg-[#141414] border border-white/10 p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <Shield className="w-5 h-5 text-[#E50914]" />
                  <h3 className="font-display text-2xl font-bold text-white">Channel Management</h3>
                </div>
                <button
                  type="button"
                  onClick={() => void handleClearInactive()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0A0A0A] border border-white/15 hover:border-[#E50914] text-xs font-semibold text-white flex items-center gap-2 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[#E50914]" />
                  <span>Clear Inactive Rooms</span>
                </button>
              </div>

              {actionNotice && (
                <p className="mt-3 text-xs text-white">{actionNotice}</p>
              )}

              <div className="mt-4 divide-y divide-white/10">
                {(metrics?.rooms || []).map((room) => (
                  <div
                    key={room.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      {editingRoomId === room.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            maxLength={60}
                            className="min-h-[38px] rounded-lg bg-[#0A0A0A] border border-[#E50914] px-3 text-sm text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRenameRoom(room)}
                            className="min-h-[38px] px-3 rounded-lg bg-[#E50914] text-xs font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRoomId(null)}
                            className="min-h-[38px] px-2 text-xs text-neutral-400"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-white truncate">{room.name}</p>
                          <p className="text-xs text-neutral-400 font-mono tabular-nums">
                            {room.frequency} · {room.type} · {room.peerCount} active
                          </p>
                        </>
                      )}
                    </div>

                    {room.type === 'public' && editingRoomId !== room.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoomId(room.id);
                          setEditingName(room.name);
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0A0A0A] border border-white/10 hover:border-[#E50914] text-xs text-neutral-200 flex items-center gap-1.5 self-start sm:self-auto transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Rename</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
