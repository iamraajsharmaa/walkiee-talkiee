import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Instagram, Lock, ShieldCheck, Wifi } from 'lucide-react';

export const AboutSection: React.FC = () => {
  const [portraitFailed, setPortraitFailed] = useState(false);

  return (
    <section id="about" className="py-12 md:py-16 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Creator Portrait with Glowing Crimson Accent Border */}
          <motion.div
            initial={{ opacity: 0, x: -18 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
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
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7 space-y-6"
          >
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                Built for Instant Voice, Engineered for Zero Eavesdropping.
              </h2>
              <p className="mt-4 text-base text-neutral-300 leading-relaxed">
                Walkiee Talkiee brings the immediacy of hardware walkie-talkies to any phone or desktop browser. Instead of ringing, waiting, or recording conversations on cloud servers, voice travels peer-to-peer between operators tuned to the same room frequency.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#141414] border border-white/10 p-4">
                <Lock className="w-5 h-5 text-[#E50914]" />
                <h3 className="mt-3 text-sm font-semibold text-white">Room-Only Audio</h3>
                <p className="mt-1 text-xs text-neutral-400 leading-relaxed">
                  Voice streams never touch the admin console or cloud storage.
                </p>
              </div>
              <div className="rounded-2xl bg-[#141414] border border-white/10 p-4">
                <Wifi className="w-5 h-5 text-[#E50914]" />
                <h3 className="mt-3 text-sm font-semibold text-white">Offline Queuing</h3>
                <p className="mt-1 text-xs text-neutral-400 leading-relaxed">
                  Clips recorded offline cache in IndexedDB and dispatch on reconnect.
                </p>
              </div>
              <div className="rounded-2xl bg-[#141414] border border-white/10 p-4">
                <ShieldCheck className="w-5 h-5 text-[#E50914]" />
                <h3 className="mt-3 text-sm font-semibold text-white">Numbers-Only Stats</h3>
                <p className="mt-1 text-xs text-neutral-400 leading-relaxed">
                  Platform analytics track only aggregate counts, never user audio.
                </p>
              </div>
            </div>

            <div className="pt-2">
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
      </div>
    </section>
  );
};
