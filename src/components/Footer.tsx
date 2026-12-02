import React from 'react';

interface FooterProps {
  onOpenHowToPlay: () => void;
  onOpenLoadCode: () => void;
  onOpenMyBets: () => void;
  onOpenDeposit: () => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenHowToPlay,
  onOpenLoadCode,
  onOpenMyBets,
  onOpenDeposit,
  onOpenTerms,
  onOpenPrivacy,
}) => {
  return (
    <footer className="border-t border-slate-200 bg-white pb-24 pt-8 text-slate-600 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-400 lg:pb-10">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 space-y-6">
        <div className="space-y-2.5 max-w-xl">
          <div className="font-display text-lg font-extrabold tracking-tight">
            <span className="text-slate-900 dark:text-white">Nexus</span>
            <span className="text-[#006B8F] dark:text-[#00B4D8]">Pro</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Betting is for adults aged 18 and over. Set a budget before you play and never stake
            money you need for other things.
          </p>
        </div>

        <div className="grid max-w-md grid-cols-2 gap-y-2.5 gap-x-8 text-xs font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="text-left hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            How to play
          </button>
          <button
            type="button"
            onClick={onOpenLoadCode}
            className="text-left hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Load a code
          </button>
          <button
            type="button"
            onClick={onOpenMyBets}
            className="text-left hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            My bets
          </button>
          <button
            type="button"
            onClick={onOpenDeposit}
            className="text-left hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Deposit
          </button>
          <button
            type="button"
            onClick={onOpenTerms}
            className="text-left hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Terms
          </button>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="text-left hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Privacy
          </button>
        </div>

        <div className="flex items-center gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
          <span className="inline-flex h-6 items-center justify-center rounded border border-slate-300 px-1.5 font-mono-num text-[11px] font-bold text-slate-600 dark:border-white/20 dark:text-slate-300">
            18+
          </span>
          <span>© 2026 NexusPro. Play responsibly.</span>
        </div>
      </div>
    </footer>
  );
};
