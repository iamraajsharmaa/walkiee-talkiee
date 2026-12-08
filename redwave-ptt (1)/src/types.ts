export type NavSection = 'home' | 'rooms' | 'walkie' | 'friends' | 'about' | 'admin';
export type WalkieSkin = 'nokia' | 'cyberpunk' | 'gameboy' | 'crimson';

export interface WalkieRoom {
  id: string;
  name: string;
  type: 'public' | 'private';
  frequency: string;
  code: string;
  description: string;
  peerCount: number;
  isDefault?: boolean;
  isActive: boolean;
  createdBy?: string;
}

export interface RoomPeer {
  id: string;
  callsign: string;
  isTalking: boolean;
  batteryLevel?: number;
  batteryCharging?: boolean;
}

export interface OnlineOperator {
  id: string;
  callsign: string;
  roomId: string;
  batteryLevel?: number;
  batteryCharging?: boolean;
}

export interface FriendContact {
  id: string;
  callsign: string;
  name: string;
  addedAt: number;
}

export interface QuickVoicePreset {
  id: string;
  phrase: string;
  translation: string;
  emoji: string;
  speechText: string;
  urgent?: boolean;
}

export interface CustomVoiceClip {
  id: string;
  label: string;
  emoji: string;
  audioDataUrl: string;
  durationMs: number;
  createdAt: number;
}

export interface VoiceBlastEvent {
  blastId: string;
  fromPeerId?: string;
  senderCallsign: string;
  presetId?: string;
  label: string;
  emoji: string;
  isCustom: boolean;
  audioDataUrl?: string;
  sentAt: number;
}

export interface OperatorProfile {
  callsign: string;
  displayName: string;
  preferredChannel: string;
  hasCustomCallsign?: boolean;
  updatedAt: number;
}

export interface QueuedVoiceClip {
  id: string;
  roomId: string;
  roomName: string;
  callsign: string;
  audioDataUrl: string;
  durationMs: number;
  createdAt: number;
}

export interface QueuedContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: number;
}

export interface TimeCapsuleClip {
  id: string;
  roomId: string;
  senderCallsign: string;
  label: string;
  audioDataUrl: string;
  createdAt: number;
  unlockAt: number;
  played?: boolean;
}

export interface SquadPoll {
  id: string;
  roomId: string;
  creatorCallsign: string;
  question: string;
  optionA: string;
  optionB: string;
  votesA: number;
  votesB: number;
  myVote?: 'A' | 'B';
  createdAt: number;
  endsAt: number;
  ended: boolean;
}

export interface ReactionSnap {
  id: string;
  roomId: string;
  senderCallsign: string;
  imageDataUrl: string;
  createdAt: number;
  expiresAt: number;
}

export interface AdminMetrics {
  activeUsersCount: number;
  realAppInstallsCount: number;
  activeRoomsCount: number;
  totalVoiceClipsSentCount: number;
  rooms: WalkieRoom[];
}
