import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  Instagram,
  Lock,
  Radio,
  ShieldCheck,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { ContactSection } from './ContactSection';

interface AboutSectionProps {
  isOnline?: boolean;
  isInstalled?: boolean;
  onInstallClick?: () => void;
}

export const AboutSection: React.FC<AboutSectionProps> = ({
  isOnline = true,
  isInstalled = false,
  onInstallClick,
}) => {
  const [portraitFailed, setPortraitFailed] = useState(false);

  return (
    <div id="about" className="py-10 md:py-14 space-y-12">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Creator Portrait with Glowing Crimson Accent Border */}
          <motion.div
            initial={{ opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-5 flex flex-col items-center lg:items-start"
          >
            <div className="relative w-full max-w-sm rounded-3xl p-1.5 bg-gradient-to-br from-[#E50914] via-[#7f050b] to-[#141414] shadow-[0_0_40px_rgba(229,9,20,0.3)]">
              <div className="rounded-[20px] overflow-hidden bg-[#141414] aspect-[4/5]">
                {!portraitFailed ? (
                  <img
                    src="/assets/aistudio/raj_sharma_c2403644.jpeg"
                    alt="Raaj Sharma — Creator of Walkiee Talkiee"
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitFailed(true)}
                    className="w-full h-full object-cover object-[center_20%] scale-[1.18]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-[#141414] p-6 text-center">
                    <span className="font-display text-4xl font-bold text-[#E50914]">RS</span>
                    <span className="mt-2 text-sm font-semibold text-white">Raaj Sharma</span>
                  </div>
                )}
              </div>
            </div>
            <div className="mt-4 text-center lg:text-left">
              <p className="font-display text-2xl font-bold text-white tracking-tight">
                Raaj Sharma
              </p>
              <p className="text-sm text-neutral-400">
                Creator &amp; Lead Systems Architect · Walkiee Talkiee
              </p>
            </div>
          </motion.div>

          {/* Story & Privacy Architecture */}
          <motion.div
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7 space-y-6"
          >
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                Built for Instant Voice, Engineered for Zero Eavesdropping.
              </h1>
              <p className="mt-4 text-base text-neutral-300 leading-relaxed">
                Walkiee Talkiee brings the immediacy of hardware walkie-talkies to any phone or desktop browser. Instead of ringing, waiting, or recording conversations on cloud servers, voice travels peer-to-peer between operators tuned to the same room frequency.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#141414] border border-white/10 p-4">
                <Lock className="w-5 h-5 text-[#E50914]" />
                <h2 className="mt-3 text-sm font-semibold text-white">Room-Only Audio</h2>
                <p className="mt-1 text-xs text-neutral-400 leading-relaxed">
                  Voice streams never touch the admin console or permanent cloud storage.
                </p>
              </div>
              <div className="rounded-2xl bg-[#141414] border border-white/10 p-4">
                <Wifi className="w-5 h-5 text-[#E50914]" />
                <h2 className="mt-3 text-sm font-semibold text-white">Offline Queuing</h2>
                <p className="mt-1 text-xs text-neutral-400 leading-relaxed">
                  Clips recorded offline cache in IndexedDB and dispatch on reconnect.
                </p>
              </div>
              <div className="rounded-2xl bg-[#141414] border border-white/10 p-4">
                <ShieldCheck className="w-5 h-5 text-[#E50914]" />
                <h2 className="mt-3 text-sm font-semibold text-white">Numbers-Only Stats</h2>
                <p className="mt-1 text-xs text-neutral-400 leading-relaxed">
                  Platform analytics track only aggregate counts, never user audio.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href="https://www.instagram.com/iam_raajsharmaa/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-magnetic-red inline-flex items-center gap-2.5 min-h-[48px] px-6 py-3 rounded-xl bg-[#141414] border border-[#E50914]/60 text-white text-sm font-semibold shadow-[0_0_24px_rgba(229,9,20,0.22)] hover:shadow-[0_0_32px_rgba(229,9,20,0.45)] transition-all"
              >
                <Instagram className="w-5 h-5" />
                <span>Follow on Instagram</span>
              </a>
            </div>
          </motion.div>
        </div>

        {/* How Real-Time Rooms & Voice Work */}
        <div className="rounded-3xl bg-[#141414] border border-white/10 p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <Radio className="w-6 h-6 text-[#E50914]" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              How Real-Time Rooms &amp; Voice Work
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-5 space-y-2">
              <span className="text-xs font-mono font-bold text-[#E50914]">STEP 01</span>
              <h3 className="text-base font-semibold text-white">Create or Join by Code</h3>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                Generate a 6-character Private Room code or pick a public channel on the Rooms page, then tap Share on WhatsApp. Friends opening the invite link auto-join directly.
              </p>
            </div>
            <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-5 space-y-2">
              <span className="text-xs font-mono font-bold text-[#E50914]">STEP 02</span>
              <h3 className="text-base font-semibold text-white">Hold to Talk &amp; Quick Voices</h3>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                Press and hold the crimson PTT button for live WebRTC peer-to-peer speech, or tap any preset or custom recorded voice clip to blast alerts instantly.
              </p>
            </div>
            <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-5 space-y-2">
              <span className="text-xs font-mono font-bold text-[#E50914]">STEP 03</span>
              <h3 className="text-base font-semibold text-white">60s Ephemeral Auto-Clean</h3>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                Short Base64 fallback voice clips automatically purge after 60 seconds, keeping rooms private and avoiding paid cloud storage.
              </p>
            </div>
          </div>
        </div>

        {/* PWA Install Steps (Android & iOS) */}
        <div className="rounded-3xl bg-[#141414] border border-white/10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Smartphone className="w-6 h-6 text-[#E50914]" />
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Install App on Android &amp; iPhone
                </h2>
                <p className="text-xs sm:text-sm text-neutral-400">
                  Run Walkiee Talkiee full-screen from your home screen with offline caching and push voice alerts.
                </p>
              </div>
            </div>
            {!isInstalled && onInstallClick && (
              <button
                type="button"
                onClick={onInstallClick}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Install App</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-5 space-y-2">
              <h3 className="text-base font-semibold text-white">Android (Chrome / Edge / Samsung Internet)</h3>
              <ol className="text-xs sm:text-sm text-neutral-300 space-y-1.5 list-decimal list-inside">
                <li>Tap the crimson <strong className="text-white">Install App</strong> button in the header.</li>
                <li>If prompted, tap <strong className="text-white">Install</strong> (or open Chrome Menu ⋮ → <strong className="text-white">Add to Home screen</strong>).</li>
                <li>Allow Microphone &amp; Notification permissions when opening the installed app.</li>
              </ol>
            </div>
            <div className="rounded-2xl bg-[#0A0A0A] border border-white/10 p-5 space-y-2">
              <h3 className="text-base font-semibold text-white">iPhone &amp; iPad (Safari)</h3>
              <ol className="text-xs sm:text-sm text-neutral-300 space-y-1.5 list-decimal list-inside">
                <li>Open Walkiee Talkiee inside <strong className="text-white">Safari</strong>.</li>
                <li>Tap the <strong className="text-white">Share</strong> icon in Safari&apos;s bottom toolbar.</li>
                <li>Scroll down and tap <strong className="text-white">Add to Home Screen</strong> → <strong className="text-white">Add</strong>.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <ContactSection isOnline={isOnline} />
    </div>
  );
};
