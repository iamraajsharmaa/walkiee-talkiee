import React from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface InstallModalProps {
  open: boolean;
  isIOS: boolean;
  onClose: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({ open, isIOS, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#141414] border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-bold text-white tracking-tight">
              Install Walkiee Talkiee
            </h3>
            <p className="mt-1 text-sm text-neutral-400">
              Add to your home screen for instant offline transceiver access.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install guide"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {isIOS ? (
            <div className="rounded-xl bg-[#0A0A0A] border border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Share className="w-4 h-4 text-[#E50914]" />
                <span>iPhone &amp; iPad (Safari)</span>
              </div>
              <ol className="text-sm text-neutral-300 space-y-2 list-decimal list-inside">
                <li>
                  Tap the <span className="text-white font-semibold">Share</span> icon in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <span className="text-white font-semibold">Add to Home Screen</span>.
                </li>
                <li>
                  Tap <span className="text-white font-semibold">Add</span> in the top-right corner to launch standalone.
                </li>
              </ol>
            </div>
          ) : (
            <div className="rounded-xl bg-[#0A0A0A] border border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Smartphone className="w-4 h-4 text-[#E50914]" />
                <span>Android &amp; Desktop (Chrome / Edge)</span>
              </div>
              <ol className="text-sm text-neutral-300 space-y-2 list-decimal list-inside">
                <li>
                  Open the browser menu (<span className="text-white font-semibold">⋮</span>) in the top corner.
                </li>
                <li>
                  Select <span className="text-white font-semibold">Install App</span> or{' '}
                  <span className="text-white font-semibold">Add to Home screen</span>.
                </li>
                <li>
                  Confirm installation to enable offline voice clip queuing and instant launch.
                </li>
              </ol>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Got It</span>
          </button>
        </div>
      </div>
    </div>
  );
};
