import { playSquelchEnd, playSquelchStart } from './radioAudio';
import type { QuickVoicePreset, VoiceBlastEvent } from '../types';

export const QUICK_VOICE_PRESETS: QuickVoicePreset[] = [
  {
    id: 'chalega',
    phrase: 'Chalega?',
    translation: "Let's go?",
    emoji: '🚀',
    speechText: 'Chalega?',
  },
  {
    id: 'momos',
    phrase: 'Momos khane chalein?',
    translation: "Let's go eat momos?",
    emoji: '🥟',
    speechText: 'Momos khane chalein?',
  },
  {
    id: 'chai',
    phrase: 'Chai peene chalein?',
    translation: "Let's go drink tea?",
    emoji: '☕',
    speechText: 'Chai peene chalein?',
  },
  {
    id: 'call-utha',
    phrase: 'Call utha!',
    translation: 'Pick up the call!',
    emoji: '📞',
    speechText: 'Call utha!',
  },
  {
    id: 'kahan-hai',
    phrase: 'Kahan hai bhai?',
    translation: 'Where are you?',
    emoji: '📍',
    speechText: 'Kahan hai bhai?',
  },
  {
    id: 'five-mins',
    phrase: '5 minute mein aa raha hoon',
    translation: 'Coming in 5 mins',
    emoji: '⏱️',
    speechText: 'Paanch minute mein aa raha hoon.',
  },
  {
    id: 'free-hai',
    phrase: 'Free hai kya?',
    translation: 'Are you free?',
    emoji: '💬',
    speechText: 'Free hai kya?',
  },
  {
    id: 'game',
    phrase: 'Game khelte hain?',
    translation: "Let's play?",
    emoji: '🎮',
    speechText: 'Game khelte hain?',
  },
  {
    id: 'bahar-aa',
    phrase: 'Bahar aa jaldi',
    translation: 'Come outside fast',
    emoji: '⚡',
    speechText: 'Bahar aa jaldi!',
  },
  {
    id: 'emergency',
    phrase: 'Emergency — turant baat kar',
    translation: 'Emergency — talk now',
    emoji: '🚨',
    speechText: 'Emergency! Turant baat kar!',
    urgent: true,
  },
];

function selectNaturalVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('hi-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices[0]
  );
}

export function speakPresetPhrase(text: string, volume = 0.85, urgent = false): void {
  playSquelchStart(volume);

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = selectNaturalVoice();
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = 'hi-IN';
      }
      utterance.rate = urgent ? 1.08 : 0.98;
      utterance.pitch = urgent ? 1.06 : 1.0;
      utterance.volume = Math.max(0.1, Math.min(1, volume));
      utterance.onend = () => {
        playSquelchEnd(volume * 0.7);
      };
      window.speechSynthesis.speak(utterance);
      return;
    } catch {
      // Fallback to roger beep
    }
  }

  setTimeout(() => playSquelchEnd(volume * 0.7), 260);
}

export async function playBlastAudio(
  blast: Pick<VoiceBlastEvent, 'isCustom' | 'audioDataUrl' | 'label' | 'presetId'>,
  volume = 0.85,
  isMuted = false,
): Promise<void> {
  if (isMuted) return;

  if (blast.isCustom && blast.audioDataUrl) {
    playSquelchStart(volume * 0.8);
    const audio = new Audio(blast.audioDataUrl);
    audio.volume = Math.max(0.1, Math.min(1, volume));
    audio.onended = () => playSquelchEnd(volume * 0.65);
    try {
      await audio.play();
    } catch {
      // Autoplay may be blocked until user interaction
    }
    return;
  }

  const preset = QUICK_VOICE_PRESETS.find((p) => p.id === blast.presetId);
  speakPresetPhrase(preset?.speechText || blast.label, volume, preset?.urgent);
}

export async function requestPushNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function triggerVoiceBlastPushNotification(
  blast: VoiceBlastEvent,
  volume = 0.85,
  isMuted = false,
): Promise<void> {
  // Always attempt exact audio playback immediately on receipt
  void playBlastAudio(blast, volume, isMuted);

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const title = `${blast.senderCallsign} sent: ${blast.label} ${blast.emoji}`;
  const options: NotificationOptions = {
    body: blast.isCustom
      ? 'Tap to replay custom voice message'
      : 'Tap to replay voice alert',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `redwave-blast-${blast.blastId}`,
    data: blast,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fallback to direct Notification API
  }

  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      void playBlastAudio(blast, volume, isMuted);
      notification.close();
    };
  } catch {
    // Ignore unsupported notification environments
  }
}
