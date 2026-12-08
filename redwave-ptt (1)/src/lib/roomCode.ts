export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function formatRoomCode(code: string): string {
  const clean = normalizeRoomCode(code);
  if (clean === 'PUBLIC' || clean.length !== 6) {
    return clean || code;
  }
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}

export function generatePrivateCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let prefix = '';
  for (let i = 0; i < 4; i++) {
    prefix += letters[Math.floor(Math.random() * letters.length)];
  }
  const digits = String(Math.floor(10 + Math.random() * 89));
  return `${prefix}${digits}`;
}

function getAppOrigin(): string {
  if (typeof window === 'undefined') return 'https://walkiee-talkiee.pages.dev';
  const origin = window.location.origin;
  if (!origin || origin.startsWith('file:') || origin === 'null') {
    return 'https://walkiee-talkiee.pages.dev';
  }
  return origin;
}

export function getRoomQueryParam(room: { id: string; type: 'public' | 'private'; code: string }): string {
  return room.type === 'private' ? formatRoomCode(room.code) : room.id;
}

export function buildRoomInviteUrl(room: { id: string; type: 'public' | 'private'; code: string }): string {
  const param = getRoomQueryParam(room);
  return `${getAppOrigin()}/?room=${encodeURIComponent(param)}`;
}

export function buildWhatsAppInviteUrl(room: {
  id: string;
  name: string;
  type: 'public' | 'private';
  frequency?: string;
  code: string;
}): string {
  const inviteUrl = buildRoomInviteUrl(room);
  const label =
    room.type === 'private'
      ? `Code: ${formatRoomCode(room.code)}`
      : `${room.name}${room.frequency ? ` · ${room.frequency}` : ''}`;
  const message = `Hey! Join my Live Walkie-Talkie Room "${room.name}" (${label}) so we can talk & send voice alerts: ${inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
