import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Send, X } from 'lucide-react';
import { convertVideoFrameToGameBoyPixel } from '../lib/pixelSnap';
import { playCameraShutter } from '../lib/radioAudio';

interface ReactionSnapModalProps {
  open: boolean;
  volume: number;
  isMuted: boolean;
  onClose: () => void;
  onSendSnap: (imageDataUrl: string) => Promise<void>;
}

export const ReactionSnapModal: React.FC<ReactionSnapModalProps> = ({
  open,
  volume,
  isMuted,
  onClose,
  onSendSnap,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [pixelPreview, setPixelPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setPixelPreview(null);
      setCameraError(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setCameraError(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
          audio: false,
        });
        if (cancelled) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch {
        setCameraError('Allow front camera access to capture an 8-bit GameBoy Reaction Snap.');
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open]);

  if (!open) return null;

  const handleCapture = () => {
    if (!videoRef.current || !cameraReady) return;
    if (!isMuted) playCameraShutter(volume);
    const dataUrl = convertVideoFrameToGameBoyPixel(videoRef.current, 96, 72);
    if (dataUrl) {
      setPixelPreview(dataUrl);
    }
  };

  const handleSend = async () => {
    if (!pixelPreview || sending) return;
    setSending(true);
    try {
      await onSendSnap(pixelPreview);
      stopCamera();
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="GameBoy Pixel Reaction Snap"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#141414] border border-white/15 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl font-bold text-white">
              8-Bit Reaction Snap
            </h3>
            <p className="text-xs text-neutral-400">
              Flashes on room LCDs for 10 seconds then auto-deletes
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close camera modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#0A0A0A] border border-white/10 text-neutral-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Viewfinder or Pixel Preview */}
        <div className="rounded-2xl overflow-hidden border border-[#9BBC0F]/40 bg-[#0F380F] aspect-[4/3] relative flex items-center justify-center">
          {pixelPreview ? (
            <img
              src={pixelPreview}
              alt="8-bit GameBoy monochrome preview"
              style={{ imageRendering: 'pixelated' }}
              className="w-full h-full object-contain"
            />
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover scale-x-[-1]"
            />
          )}

          {cameraError && (
            <div className="absolute inset-0 bg-[#0A0A0A]/90 flex items-center justify-center p-4 text-center text-xs text-[#E50914]">
              {cameraError}
            </div>
          )}
        </div>

        {/* Actions */}
        {!pixelPreview ? (
          <button
            type="button"
            disabled={!cameraReady || Boolean(cameraError)}
            onClick={handleCapture}
            className="w-full min-h-[48px] rounded-xl bg-[#E50914] hover:bg-[#c80812] disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Camera className="w-4 h-4" />
            <span>Snap 8-Bit Photo</span>
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPixelPreview(null)}
              className="flex-1 min-h-[48px] rounded-xl bg-[#0A0A0A] border border-white/15 hover:border-white/40 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retake</span>
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSend()}
              className="flex-1 min-h-[48px] rounded-xl bg-[#306230] hover:bg-[#3f7a3f] border border-[#9BBC0F]/60 text-[#9BBC0F] text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Sending...' : 'Flash (10s)'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
