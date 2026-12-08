import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const PORT = 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface RoomMeta {
  id: string;
  name: string;
  type: 'public' | 'private';
  frequency: string;
  code: string;
  description: string;
  isDefault?: boolean;
  isActive: boolean;
  createdAt: number;
}

interface PeerClient {
  id: string;
  ws: WebSocket;
  callsign: string;
  roomId: string;
  isTalking: boolean;
  joinedAt: number;
  batteryLevel?: number;
  batteryCharging?: boolean;
}

interface PersistedStats {
  totalInstalls: number;
  totalVoiceClipsSent: number;
}

interface PersistedAdmin {
  salt: string;
  hash: string;
}

const STATS_FILE = '/tmp/redwave_stats.json';
const ADMIN_FILE = '/tmp/redwave_admin.json';
const ROOMS_FILE = '/tmp/redwave_rooms.json';

function loadStats(): PersistedStats {
  try {
    if (fs.existsSync(STATS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
      return {
        totalInstalls: typeof parsed.totalInstalls === 'number' ? parsed.totalInstalls : 0,
        totalVoiceClipsSent: typeof parsed.totalVoiceClipsSent === 'number' ? parsed.totalVoiceClipsSent : 0,
      };
    }
  } catch {
    // Fallback to zeroed counters
  }
  return { totalInstalls: 0, totalVoiceClipsSent: 0 };
}

function saveStats(stats: PersistedStats): void {
  try {
    fs.writeFileSync(STATS_FILE, JSON.stringify(stats), 'utf8');
  } catch {
    // Ignore transient fs errors
  }
}

function loadClaimedAdmin(): PersistedAdmin | null {
  try {
    if (fs.existsSync(ADMIN_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8'));
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        return parsed;
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

function saveClaimedAdmin(admin: PersistedAdmin): void {
  try {
    fs.writeFileSync(ADMIN_FILE, JSON.stringify(admin), 'utf8');
  } catch {
    // Ignore
  }
}

const DEFAULT_PUBLIC_ROOMS: RoomMeta[] = [
  {
    id: 'chai',
    name: 'Chai & Chill',
    type: 'public',
    frequency: '144.390 MHz',
    code: 'PUBLIC',
    description: 'Open frequency for chai breaks, casual banter, and instant check-ins.',
    isDefault: true,
    isActive: true,
    createdAt: Date.now(),
  },
  {
    id: 'gaming',
    name: 'Gaming Squad',
    type: 'public',
    frequency: '146.520 MHz',
    code: 'PUBLIC',
    description: 'Zero-lag tactical callouts for co-op lobbies and raids.',
    isDefault: true,
    isActive: true,
    createdAt: Date.now(),
  },
  {
    id: 'night-riders',
    name: 'Night Riders',
    type: 'public',
    frequency: '446.000 MHz',
    code: 'PUBLIC',
    description: 'Late-night drives, highway convoys, and open-air squad talk.',
    isDefault: true,
    isActive: true,
    createdAt: Date.now(),
  },
];

function loadInitialRooms(): Map<string, RoomMeta> {
  const map = new Map<string, RoomMeta>(DEFAULT_PUBLIC_ROOMS.map((r) => [r.id, r]));
  try {
    if (fs.existsSync(ROOMS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const r of parsed) {
          if (r && typeof r.id === 'string' && !r.isDefault) {
            map.set(r.id, r);
          }
        }
      }
    }
  } catch {
    // Ignore corrupt cache
  }
  return map;
}

function saveCustomRooms(map: Map<string, RoomMeta>): void {
  try {
    const custom = Array.from(map.values()).filter((r) => !r.isDefault);
    fs.writeFileSync(ROOMS_FILE, JSON.stringify(custom), 'utf8');
  } catch {
    // Ignore
  }
}

function generatePrivateCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let prefix = '';
  for (let i = 0; i < 4; i++) {
    prefix += letters[crypto.randomInt(0, letters.length)];
  }
  const digits = String(crypto.randomInt(10, 99));
  return `${prefix}${digits}`;
}

const stats: PersistedStats = loadStats();
let claimedAdmin: PersistedAdmin | null = loadClaimedAdmin();
const activeTokens = new Map<string, number>();
const rooms = loadInitialRooms();

const peers = new Map<string, PeerClient>();

interface ServerPoll {
  id: string;
  roomId: string;
  creatorCallsign: string;
  question: string;
  optionA: string;
  optionB: string;
  votesA: Set<string>;
  votesB: Set<string>;
  createdAt: number;
  endsAt: number;
  ended: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

const activePolls = new Map<string, ServerPoll>();

function getPeersInRoom(roomId: string): PeerClient[] {
  const list: PeerClient[] = [];
  for (const peer of peers.values()) {
    if (peer.roomId === roomId && peer.ws.readyState === WebSocket.OPEN) {
      list.push(peer);
    }
  }
  return list;
}

function getActiveRoomsCount(): number {
  let count = 0;
  for (const room of rooms.values()) {
    if (room.isActive || getPeersInRoom(room.id).length > 0) {
      count += 1;
    }
  }
  return count;
}

function buildPublicRoomsSnapshot() {
  const result: Array<{
    id: string;
    name: string;
    type: 'public' | 'private';
    frequency: string;
    code: string;
    description: string;
    peerCount: number;
    isDefault: boolean;
    isActive: boolean;
  }> = [];

  for (const room of rooms.values()) {
    if (room.type === 'public') {
      result.push({
        id: room.id,
        name: room.name,
        type: room.type,
        frequency: room.frequency,
        code: room.code,
        description: room.description,
        peerCount: getPeersInRoom(room.id).length,
        isDefault: Boolean(room.isDefault),
        isActive: room.isActive,
      });
    }
  }
  return result;
}

function serializePollForPeer(poll: ServerPoll, peerId: string) {
  return {
    id: poll.id,
    roomId: poll.roomId,
    creatorCallsign: poll.creatorCallsign,
    question: poll.question,
    optionA: poll.optionA,
    optionB: poll.optionB,
    votesA: poll.votesA.size,
    votesB: poll.votesB.size,
    myVote: poll.votesA.has(peerId) ? 'A' : poll.votesB.has(peerId) ? 'B' : undefined,
    createdAt: poll.createdAt,
    endsAt: poll.endsAt,
    ended: poll.ended || Date.now() >= poll.endsAt,
  };
}

function broadcastRoomPoll(roomId: string): void {
  const poll = activePolls.get(roomId);
  if (!poll) return;
  for (const peer of getPeersInRoom(roomId)) {
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(
        JSON.stringify({
          type: 'room:poll',
          roomId,
          poll: serializePollForPeer(poll, peer.id),
        }),
      );
    }
  }
}

function broadcastRoomState(roomId: string): void {
  const roomPeers = getPeersInRoom(roomId);
  const payload = JSON.stringify({
    type: 'room:state',
    roomId,
    peers: roomPeers.map((p) => ({
      id: p.id,
      callsign: p.callsign,
      isTalking: p.isTalking,
      batteryLevel: p.batteryLevel,
      batteryCharging: p.batteryCharging,
    })),
    activeUsersCount: peers.size,
    activeRoomsCount: getActiveRoomsCount(),
  });
  for (const peer of roomPeers) {
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(payload);
    }
  }
}

function getOnlineOperatorsSnapshot() {
  return Array.from(peers.values())
    .filter((p) => p.ws.readyState === WebSocket.OPEN)
    .map((p) => ({
      id: p.id,
      callsign: p.callsign,
      roomId: p.roomId,
      batteryLevel: p.batteryLevel,
      batteryCharging: p.batteryCharging,
    }));
}

function broadcastGlobalPulse(): void {
  const payload = JSON.stringify({
    type: 'pulse:update',
    activeUsersCount: peers.size,
    activeRoomsCount: getActiveRoomsCount(),
    totalInstalls: stats.totalInstalls,
    totalVoiceClipsSent: stats.totalVoiceClipsSent,
    publicRooms: buildPublicRoomsSnapshot(),
    onlineOperators: getOnlineOperatorsSnapshot(),
  });
  for (const peer of peers.values()) {
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(payload);
    }
  }
}

function hashPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 64).toString('hex');
}

function verifyPin(pin: string): boolean {
  const envPin = (process.env.ADMIN_PIN || '').trim();
  if (envPin.length > 0) {
    const a = Buffer.from(pin, 'utf8');
    const b = Buffer.from(envPin, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  if (!claimedAdmin) return false;
  const computed = Buffer.from(hashPin(pin, claimedAdmin.salt), 'hex');
  const stored = Buffer.from(claimedAdmin.hash, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

function createAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeTokens.set(token, Date.now() + 12 * 60 * 60 * 1000);
  return token;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const expiresAt = activeTokens.get(token);
  if (!expiresAt || expiresAt < Date.now()) {
    activeTokens.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Public room directory & live metrics (no private room codes, no audio)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeUsers: peers.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({
      rooms: buildPublicRoomsSnapshot(),
      activeUsersCount: peers.size,
      activeRoomsCount: getActiveRoomsCount(),
    });
  });

  app.post('/api/rooms', (req, res) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const type = req.body?.type === 'private' ? 'private' : 'public';
    const rawFreq = typeof req.body?.frequency === 'string' ? req.body.frequency.trim() : '147.000 MHz';
    const rawDesc = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';

    if (type === 'public' && (rawName.length < 2 || rawName.length > 60)) {
      res.status(400).json({ error: 'Room name must be between 2 and 60 characters.' });
      return;
    }

    const code =
      type === 'private'
        ? rawCode.length === 6
          ? rawCode
          : generatePrivateCode()
        : 'PUBLIC';

    const resolvedName =
      rawName.length >= 2
        ? rawName.slice(0, 60)
        : type === 'private'
        ? `Private Squad ${code.slice(0, 4)}-${code.slice(4)}`
        : 'Open Channel';

    const id =
      type === 'private'
        ? code
        : resolvedName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 32) +
          '-' +
          crypto.randomBytes(2).toString('hex');

    const room: RoomMeta = {
      id,
      name: resolvedName,
      type,
      frequency: rawFreq.slice(0, 24) || '147.000 MHz',
      code,
      description: rawDesc.slice(0, 200) || (type === 'private' ? 'Encrypted 6-character private squad channel.' : ''),
      isDefault: false,
      isActive: true,
      createdAt: Date.now(),
    };
    rooms.set(id, room);
    saveCustomRooms(rooms);
    broadcastGlobalPulse();

    res.status(201).json({
      room: {
        ...room,
        peerCount: 0,
      },
    });
  });

  app.get('/api/rooms/join/:code', (req, res) => {
    const rawParam = String(req.params.code || '').trim();
    const code = rawParam.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 2 || code.length > 32) {
      res.status(400).json({ error: 'Invalid room code format.' });
      return;
    }
    for (const room of rooms.values()) {
      const normalizedRoomCode = room.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const normalizedRoomId = room.id.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const matchesPrivate = room.type === 'private' && normalizedRoomCode === code;
      const matchesPublic = room.type === 'public' && (room.id.toLowerCase() === rawParam.toLowerCase() || normalizedRoomId === code);
      if (matchesPrivate || matchesPublic) {
        res.json({
          room: {
            id: room.id,
            name: room.name,
            type: room.type,
            frequency: room.frequency,
            code: room.code,
            description: room.description,
            peerCount: getPeersInRoom(room.id).length,
            isActive: room.isActive,
          },
        });
        return;
      }
    }
    res.status(404).json({ error: 'No active room matches that code or channel.' });
  });

  app.post('/api/metrics/install', (_req, res) => {
    stats.totalInstalls += 1;
    saveStats(stats);
    broadcastGlobalPulse();
    res.json({ totalInstalls: stats.totalInstalls });
  });

  app.post('/api/metrics/voice-clip', (req, res) => {
    const count = typeof req.body?.count === 'number' && req.body.count >= 1 && req.body.count <= 25 ? Math.floor(req.body.count) : 1;
    stats.totalVoiceClipsSent += count;
    saveStats(stats);
    broadcastGlobalPulse();
    res.json({ totalVoiceClipsSent: stats.totalVoiceClipsSent });
  });

  // Admin PIN Authentication (server-verified scrypt + in-memory Bearer token)
  app.get('/api/admin/auth-status', (_req, res) => {
    const envConfigured = Boolean((process.env.ADMIN_PIN || '').trim());
    res.json({
      pinConfigured: envConfigured || Boolean(claimedAdmin),
      usesEnvPin: envConfigured,
    });
  });

  app.post('/api/admin/claim-pin', (req, res) => {
    const envConfigured = Boolean((process.env.ADMIN_PIN || '').trim());
    if (envConfigured || claimedAdmin) {
      res.status(409).json({ error: 'Admin PIN is already configured. Please sign in with your PIN.' });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (pin.length < 4 || pin.length > 16) {
      res.status(400).json({ error: 'Admin PIN must be 4 to 16 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPin(pin, salt);
    claimedAdmin = { salt, hash };
    saveClaimedAdmin(claimedAdmin);
    const token = createAdminToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!pin || !verifyPin(pin)) {
      res.status(401).json({ error: 'Invalid Admin PIN.' });
      return;
    }
    const token = createAdminToken();
    res.json({ token });
  });

  // Admin Analytics (Numbers & Room Metadata ONLY — zero audio access)
  app.get('/api/admin/metrics', requireAdminAuth, (_req, res) => {
    const roomList = Array.from(rooms.values()).map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type,
      frequency: r.frequency,
      peerCount: getPeersInRoom(r.id).length,
      isDefault: Boolean(r.isDefault),
      isActive: r.isActive,
    }));

    res.json({
      activeUsersCount: peers.size,
      realAppInstallsCount: stats.totalInstalls,
      activeRoomsCount: getActiveRoomsCount(),
      totalVoiceClipsSentCount: stats.totalVoiceClipsSent,
      rooms: roomList,
    });
  });

  app.patch('/api/admin/rooms/:roomId', requireAdminAuth, (req, res) => {
    const roomId = String(req.params.roomId || '');
    const room = rooms.get(roomId);
    if (!room) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const nextName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (nextName.length < 2 || nextName.length > 60) {
      res.status(400).json({ error: 'Room name must be 2 to 60 characters.' });
      return;
    }
    room.name = nextName;
    if (typeof req.body?.frequency === 'string' && req.body.frequency.trim().length >= 3) {
      room.frequency = req.body.frequency.trim().slice(0, 24);
    }
    rooms.set(roomId, room);
    broadcastGlobalPulse();
    res.json({ room: { ...room, peerCount: getPeersInRoom(roomId).length } });
  });

  app.delete('/api/admin/rooms/inactive', requireAdminAuth, (_req, res) => {
    let cleared = 0;
    for (const [id, room] of rooms.entries()) {
      if (!room.isDefault && getPeersInRoom(id).length === 0) {
        rooms.delete(id);
        cleared += 1;
      }
    }
    broadcastGlobalPulse();
    res.json({ cleared, activeRoomsCount: getActiveRoomsCount() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqPath = (request.url || '').split('?')[0];
    if (reqPath === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID();
    const peer: PeerClient = {
      id: clientId,
      ws,
      callsign: `OP-${clientId.slice(0, 4).toUpperCase()}`,
      roomId: 'chai',
      isTalking: false,
      joinedAt: Date.now(),
    };
    peers.set(clientId, peer);

    ws.send(
      JSON.stringify({
        type: 'session:init',
        clientId,
        activeUsersCount: peers.size,
        activeRoomsCount: getActiveRoomsCount(),
        totalInstalls: stats.totalInstalls,
        totalVoiceClipsSent: stats.totalVoiceClipsSent,
        publicRooms: buildPublicRoomsSnapshot(),
        onlineOperators: getOnlineOperatorsSnapshot(),
      }),
    );

    broadcastRoomState(peer.roomId);
    broadcastGlobalPulse();

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'room:join') {
          const prevRoom = peer.roomId;
          const nextRoomId = typeof msg.roomId === 'string' && msg.roomId.trim() ? msg.roomId.trim().slice(0, 64) : 'chai';
          if (typeof msg.callsign === 'string' && msg.callsign.trim()) {
            peer.callsign = msg.callsign.trim().slice(0, 32);
          }
          if (typeof msg.batteryLevel === 'number' && msg.batteryLevel >= 0 && msg.batteryLevel <= 100) {
            peer.batteryLevel = Math.round(msg.batteryLevel);
            peer.batteryCharging = Boolean(msg.batteryCharging);
          }

          // Ensure room exists in signaling registry if created offline or from Firestore
          if (!rooms.has(nextRoomId)) {
            rooms.set(nextRoomId, {
              id: nextRoomId,
              name: typeof msg.roomName === 'string' ? msg.roomName.slice(0, 60) : `Channel ${nextRoomId}`,
              type: msg.roomType === 'private' ? 'private' : 'public',
              frequency: typeof msg.frequency === 'string' ? msg.frequency.slice(0, 24) : '147.000 MHz',
              code: typeof msg.code === 'string' ? msg.code.slice(0, 12) : nextRoomId.toUpperCase(),
              description: '',
              isDefault: false,
              isActive: true,
              createdAt: Date.now(),
            });
            saveCustomRooms(rooms);
          }

          peer.roomId = nextRoomId;
          peer.isTalking = false;

          if (prevRoom !== nextRoomId) {
            broadcastRoomState(prevRoom);
          }
          broadcastRoomState(nextRoomId);
          broadcastGlobalPulse();

          // Notify existing room peers so they initiate WebRTC offers to newcomer
          for (const other of getPeersInRoom(nextRoomId)) {
            if (other.id !== clientId) {
              other.ws.send(
                JSON.stringify({
                  type: 'peer:joined',
                  peerId: clientId,
                  callsign: peer.callsign,
                  roomId: nextRoomId,
                }),
              );
            }
          }

          const existingPoll = activePolls.get(nextRoomId);
          if (existingPoll && Date.now() <= existingPoll.endsAt + 120_000) {
            ws.send(
              JSON.stringify({
                type: 'room:poll',
                roomId: nextRoomId,
                poll: serializePollForPeer(existingPoll, clientId),
              }),
            );
          }
          return;
        }

        if (msg.type === 'profile:update') {
          if (typeof msg.callsign === 'string' && msg.callsign.trim()) {
            peer.callsign = msg.callsign.trim().slice(0, 32);
            broadcastRoomState(peer.roomId);
            broadcastGlobalPulse();
          }
          return;
        }

        if (msg.type === 'battery:update') {
          if (typeof msg.batteryLevel === 'number' && msg.batteryLevel >= 0 && msg.batteryLevel <= 100) {
            peer.batteryLevel = Math.round(msg.batteryLevel);
            peer.batteryCharging = Boolean(msg.batteryCharging);
            broadcastRoomState(peer.roomId);
          }
          return;
        }

        // Ephemeral multi-friend Quick Voice / Custom Voice Blast (never saved, never routed to admin)
        if (msg.type === 'voice:blast') {
          const targetIds = Array.isArray(msg.targetPeerIds) ? msg.targetPeerIds.map(String) : [];
          const targetCallsigns = Array.isArray(msg.targetCallsigns)
            ? msg.targetCallsigns.map((c: unknown) => String(c).trim().toUpperCase())
            : [];
          const audioDataUrl = typeof msg.audioDataUrl === 'string' && msg.audioDataUrl.length <= 768_000
            ? msg.audioDataUrl
            : undefined;
          const label = typeof msg.label === 'string' ? msg.label.slice(0, 80) : 'Quick Voice';
          const emoji = typeof msg.emoji === 'string' ? msg.emoji.slice(0, 8) : '🎙️';
          const presetId = typeof msg.presetId === 'string' ? msg.presetId.slice(0, 48) : undefined;
          const isCustom = Boolean(msg.isCustom);

          stats.totalVoiceClipsSent += 1;
          saveStats(stats);

          const blastPacket = JSON.stringify({
            type: 'voice:blast',
            blastId: crypto.randomUUID(),
            fromPeerId: clientId,
            senderCallsign: peer.callsign,
            presetId,
            label,
            emoji,
            isCustom,
            audioDataUrl,
            sentAt: Date.now(),
          });

          const broadcastRoom = Boolean(msg.broadcastRoom);

          for (const candidate of peers.values()) {
            if (candidate.id === clientId || candidate.ws.readyState !== WebSocket.OPEN) continue;
            const matchesId = targetIds.includes(candidate.id);
            const matchesCallsign = targetCallsigns.includes(candidate.callsign.trim().toUpperCase());
            const matchesSameRoom = broadcastRoom && candidate.roomId === peer.roomId;
            if (matchesId || matchesCallsign || matchesSameRoom) {
              candidate.ws.send(blastPacket);
            }
          }

          broadcastGlobalPulse();
          return;
        }

        if (msg.type === 'ptt:start') {
          peer.isTalking = true;
          broadcastRoomState(peer.roomId);
          return;
        }

        if (msg.type === 'ptt:stop') {
          peer.isTalking = false;
          if (msg.incrementClip !== false) {
            stats.totalVoiceClipsSent += 1;
            saveStats(stats);
          }
          broadcastRoomState(peer.roomId);
          broadcastGlobalPulse();
          return;
        }

        // Direct WebRTC signaling (Offer / Answer / ICE) strictly between peers in the SAME room
        if (msg.type === 'webrtc:signal' && typeof msg.targetPeerId === 'string') {
          const target = peers.get(msg.targetPeerId);
          if (target && target.roomId === peer.roomId && target.ws.readyState === WebSocket.OPEN) {
            target.ws.send(
              JSON.stringify({
                type: 'webrtc:signal',
                fromPeerId: clientId,
                fromCallsign: peer.callsign,
                signal: msg.signal,
              }),
            );
          }
          return;
        }

        // Ephemeral room-only voice packet relay (never saved, never routed to admin)
        if (msg.type === 'room:voice-relay' && typeof msg.audioDataUrl === 'string') {
          if (msg.audioDataUrl.length > 512_000) return;
          for (const other of getPeersInRoom(peer.roomId)) {
            if (other.id !== clientId && other.ws.readyState === WebSocket.OPEN) {
              other.ws.send(
                JSON.stringify({
                  type: 'room:voice-relay',
                  fromPeerId: clientId,
                  fromCallsign: peer.callsign,
                  roomId: peer.roomId,
                  audioDataUrl: msg.audioDataUrl,
                }),
              );
            }
          }
          return;
        }

        // Ephemeral live speech caption broadcast inside the active room
        if (msg.type === 'ptt:caption' && typeof msg.text === 'string') {
          const text = msg.text.trim().slice(0, 180);
          for (const other of getPeersInRoom(peer.roomId)) {
            if (other.id !== clientId && other.ws.readyState === WebSocket.OPEN) {
              other.ws.send(
                JSON.stringify({
                  type: 'room:caption',
                  fromPeerId: clientId,
                  fromCallsign: peer.callsign,
                  roomId: peer.roomId,
                  text,
                  isFinal: Boolean(msg.isFinal),
                }),
              );
            }
          }
          return;
        }

        // Ephemeral scheduled Time Capsule relay to room peers
        if (msg.type === 'capsule:create' && typeof msg.audioDataUrl === 'string') {
          if (msg.audioDataUrl.length > 512_000) return;
          const capsulePacket = JSON.stringify({
            type: 'room:capsule',
            capsule: {
              id: typeof msg.id === 'string' ? msg.id.slice(0, 64) : crypto.randomUUID(),
              roomId: peer.roomId,
              senderCallsign: peer.callsign,
              label: typeof msg.label === 'string' ? msg.label.slice(0, 60) : 'Time Capsule',
              audioDataUrl: msg.audioDataUrl,
              createdAt: Date.now(),
              unlockAt: typeof msg.unlockAt === 'number' ? msg.unlockAt : Date.now() + 60_000,
            },
          });
          for (const other of getPeersInRoom(peer.roomId)) {
            if (other.id !== clientId && other.ws.readyState === WebSocket.OPEN) {
              other.ws.send(capsulePacket);
            }
          }
          return;
        }

        // Server-authoritative Live Squad Voice Poll (A/B LCD Vote)
        if (msg.type === 'poll:create') {
          const question = typeof msg.question === 'string' ? msg.question.trim().slice(0, 80) : '';
          const optionA = typeof msg.optionA === 'string' ? msg.optionA.trim().slice(0, 32) : '';
          const optionB = typeof msg.optionB === 'string' ? msg.optionB.trim().slice(0, 32) : '';
          if (!question || !optionA || !optionB) return;

          const prev = activePolls.get(peer.roomId);
          if (prev?.timer) clearTimeout(prev.timer);

          const durationMs =
            typeof msg.durationMs === 'number' && msg.durationMs >= 15_000 && msg.durationMs <= 300_000
              ? msg.durationMs
              : 45_000;
          const now = Date.now();
          const poll: ServerPoll = {
            id: typeof msg.id === 'string' ? msg.id.slice(0, 64) : crypto.randomUUID(),
            roomId: peer.roomId,
            creatorCallsign: peer.callsign,
            question,
            optionA,
            optionB,
            votesA: new Set(),
            votesB: new Set(),
            createdAt: now,
            endsAt: now + durationMs,
            ended: false,
          };
          poll.timer = setTimeout(() => {
            poll.ended = true;
            broadcastRoomPoll(peer.roomId);
          }, durationMs);

          activePolls.set(peer.roomId, poll);
          broadcastRoomPoll(peer.roomId);
          return;
        }

        if (msg.type === 'poll:vote') {
          const poll = activePolls.get(peer.roomId);
          if (!poll || poll.ended || Date.now() >= poll.endsAt) return;
          if (typeof msg.pollId === 'string' && msg.pollId !== poll.id) return;

          if (msg.choice === 'A') {
            poll.votesB.delete(clientId);
            poll.votesA.add(clientId);
          } else if (msg.choice === 'B') {
            poll.votesA.delete(clientId);
            poll.votesB.add(clientId);
          }
          broadcastRoomPoll(peer.roomId);
          return;
        }

        // Ephemeral 10-second GameBoy Pixel Reaction Snap relay (never stored on server)
        if (msg.type === 'room:snap' && typeof msg.imageDataUrl === 'string') {
          if (!msg.imageDataUrl.startsWith('data:image/') || msg.imageDataUrl.length > 128_000) return;
          const now = Date.now();
          const snapPacket = JSON.stringify({
            type: 'room:snap',
            snap: {
              id: typeof msg.id === 'string' ? msg.id.slice(0, 64) : crypto.randomUUID(),
              roomId: peer.roomId,
              senderCallsign: peer.callsign,
              imageDataUrl: msg.imageDataUrl,
              createdAt: now,
              expiresAt: now + 10_000,
            },
          });
          for (const other of getPeersInRoom(peer.roomId)) {
            if (other.id !== clientId && other.ws.readyState === WebSocket.OPEN) {
              other.ws.send(snapPacket);
            }
          }
          return;
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      const leftRoomId = peer.roomId;
      peers.delete(clientId);
      for (const other of getPeersInRoom(leftRoomId)) {
        other.ws.send(
          JSON.stringify({
            type: 'peer:left',
            peerId: clientId,
            roomId: leftRoomId,
          }),
        );
      }
      broadcastRoomState(leftRoomId);
      broadcastGlobalPulse();
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`RedWave PTT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
