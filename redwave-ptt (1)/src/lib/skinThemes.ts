export type WalkieSkin = 'nokia' | 'cyberpunk' | 'gameboy' | 'crimson';

export interface SkinThemeConfig {
  id: WalkieSkin;
  name: string;
  shortLabel: string;
  chassisBg: string;
  chassisBorder: string;
  innerSurfaceBg: string;
  lcdBg: string;
  lcdBorder: string;
  lcdText: string;
  lcdSubText: string;
  lcdGlow: string;
  waveIdle: string;
  waveRx: string;
  waveTx: string;
  pttIdleBg: string;
  pttIdleBorder: string;
  pttActiveBg: string;
  pttActiveBorder: string;
  accentHex: string;
  isPcb?: boolean;
}

export const WALKIE_SKINS: SkinThemeConfig[] = [
  {
    id: 'nokia',
    name: '90s Nokia Green',
    shortLabel: '90s Nokia',
    chassisBg: 'bg-[#161915]',
    chassisBorder: 'border-[#39FF14]/30',
    innerSurfaceBg: 'bg-[#0C0E0B]',
    lcdBg: 'bg-[#081A0B]',
    lcdBorder: 'border-[#39FF14]/50',
    lcdText: 'text-[#39FF14]',
    lcdSubText: 'text-[#84ff6d]/80',
    lcdGlow: 'shadow-[inset_0_0_28px_rgba(57,255,20,0.14)]',
    waveIdle: 'bg-[#39FF14]/45',
    waveRx: 'bg-[#9EFF00]',
    waveTx: 'bg-[#FFB000]',
    pttIdleBg: 'bg-[#0F140E]',
    pttIdleBorder: 'border-[#39FF14]/35 hover:border-[#39FF14]',
    pttActiveBg: 'bg-[#1E7A14]',
    pttActiveBorder: 'border-[#39FF14]',
    accentHex: '#39FF14',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    shortLabel: 'Cyberpunk',
    chassisBg: 'bg-[#17092B]',
    chassisBorder: 'border-[#00F0FF]/35',
    innerSurfaceBg: 'bg-[#0D051A]',
    lcdBg: 'bg-[#0B041E]',
    lcdBorder: 'border-[#FF2A85]/55',
    lcdText: 'text-[#00F0FF]',
    lcdSubText: 'text-[#FF2A85]',
    lcdGlow: 'shadow-[inset_0_0_28px_rgba(255,42,133,0.18)]',
    waveIdle: 'bg-[#00F0FF]/45',
    waveRx: 'bg-[#00F0FF]',
    waveTx: 'bg-[#FF2A85]',
    pttIdleBg: 'bg-[#130726]',
    pttIdleBorder: 'border-[#FF2A85]/45 hover:border-[#00F0FF]',
    pttActiveBg: 'bg-[#D61A6D]',
    pttActiveBorder: 'border-[#00F0FF]',
    accentHex: '#FF2A85',
  },
  {
    id: 'gameboy',
    name: 'Transparent Y2K GameBoy',
    shortLabel: 'Y2K Clear',
    chassisBg: 'bg-[#261D42]/80 backdrop-blur-md skin-pcb-traces',
    chassisBorder: 'border-[#A78BFA]/45',
    innerSurfaceBg: 'bg-[#17112B]/75 backdrop-blur-sm',
    lcdBg: 'bg-[#1B2A1E]',
    lcdBorder: 'border-[#9BBC0F]/55',
    lcdText: 'text-[#C4E838]',
    lcdSubText: 'text-[#A78BFA]',
    lcdGlow: 'shadow-[inset_0_0_24px_rgba(155,188,15,0.16)]',
    waveIdle: 'bg-[#C4E838]/45',
    waveRx: 'bg-[#C4E838]',
    waveTx: 'bg-[#EC4899]',
    pttIdleBg: 'bg-[#1E1638]/85',
    pttIdleBorder: 'border-[#A78BFA]/45 hover:border-[#EC4899]',
    pttActiveBg: 'bg-[#BE185D]',
    pttActiveBorder: 'border-[#F472B6]',
    accentHex: '#A78BFA',
    isPcb: true,
  },
  {
    id: 'crimson',
    name: 'Crimson Tactical',
    shortLabel: 'Crimson',
    chassisBg: 'bg-[#141414]',
    chassisBorder: 'border-white/15',
    innerSurfaceBg: 'bg-[#0A0A0A]',
    lcdBg: 'bg-[#140708]',
    lcdBorder: 'border-[#E50914]/45',
    lcdText: 'text-[#FF4D57]',
    lcdSubText: 'text-neutral-300',
    lcdGlow: 'shadow-[inset_0_0_26px_rgba(229,9,20,0.16)]',
    waveIdle: 'bg-[#E50914]/40',
    waveRx: 'bg-[#FFB000]',
    waveTx: 'bg-[#E50914]',
    pttIdleBg: 'bg-[#0A0A0A]',
    pttIdleBorder: 'border-white/15 hover:border-[#E50914]',
    pttActiveBg: 'bg-[#E50914]',
    pttActiveBorder: 'border-[#ff4d57]',
    accentHex: '#E50914',
  },
];

const SKIN_STORAGE_KEY = 'walkiee_skin_v1';
const STREAK_STORAGE_KEY = 'walkiee_daily_streak_v1';

export interface DailyStreakState {
  count: number;
  lastDate: string;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateString(): string {
  const now = new Date(Date.now() - 86_400_000);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadSavedSkin(): WalkieSkin {
  try {
    const val = localStorage.getItem(SKIN_STORAGE_KEY);
    if (val === 'nokia' || val === 'cyberpunk' || val === 'gameboy' || val === 'crimson') {
      return val;
    }
  } catch {
    // Ignore storage error
  }
  return 'nokia';
}

export function saveSkinPreference(skin: WalkieSkin): void {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, skin);
  } catch {
    // Ignore storage error
  }
}

export function loadDailyStreak(): DailyStreakState {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyStreakState>;
      const count = typeof parsed.count === 'number' && parsed.count >= 1 ? parsed.count : 1;
      const lastDate = typeof parsed.lastDate === 'string' ? parsed.lastDate : today;
      if (lastDate === today || lastDate === yesterday) {
        return { count, lastDate };
      }
    }
  } catch {
    // Ignore storage error
  }
  const initial: DailyStreakState = { count: 1, lastDate: '' };
  return initial;
}

export function bumpDailyStreak(): DailyStreakState {
  const today = getTodayDateString();
  const yesterday = getYesterdayDateString();
  const current = loadDailyStreak();

  if (current.lastDate === today) {
    return current;
  }

  const nextCount = current.lastDate === yesterday ? current.count + 1 : 1;
  const next: DailyStreakState = { count: nextCount, lastDate: today };
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
  return next;
}
