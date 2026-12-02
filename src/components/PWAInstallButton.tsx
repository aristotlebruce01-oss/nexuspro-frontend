import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Add NexusPro to Home Screen"
        className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 text-[11px] font-bold text-slate-100 transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5 text-[#00B4D8]" />
        <span className="hidden sm:inline">Add App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Add NexusPro to iPhone Home Screen"
          className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2 text-[11px] font-bold text-slate-100 transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[#00B4D8]" />
          <span className="hidden sm:inline">Add App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#121824] dark:text-white"
            >
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-3">
                <img
                  src="/apple-touch-icon.png"
                  alt="NexusPro Home Screen Icon"
                  className="h-14 w-14 rounded-2xl border border-slate-200 shadow-md dark:border-white/15"
                />
                <div>
                  <h3 id="ios-install-title" className="font-display text-base font-extrabold">
                    Add NexusPro to Home Screen
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Launch directly from your iPhone &amp; iPad
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-300">
                <p className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#00B4D8] font-bold text-[#061826]">
                    1
                  </span>
                  <span>
                    Tap the <strong>Share</strong> icon{' '}
                    <Share className="inline h-3.5 w-3.5 text-[#006B8F] dark:text-[#38BDF8]" /> in
                    Safari.
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#00B4D8] font-bold text-[#061826]">
                    2
                  </span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong>.
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 h-10 w-full rounded-xl bg-[#00B4D8] text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-lg lg:bottom-4">
      <span className="h-2 w-2 rounded-full bg-slate-950 animate-pulse" />
      <span>Offline Mode — Cached data is being used.</span>
    </div>
  );
};
