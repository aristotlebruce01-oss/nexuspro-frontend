import React from 'react';
import { Gamepad2, ArrowLeft } from 'lucide-react';
import { CurrencyCode } from '../types/betting';

interface VirtualsViewProps {
  balance?: number;
  currency?: CurrencyCode;
  onAdjustBalance?: (delta: number, label: string, type: 'bet_stake' | 'bet_payout') => void;
  onBack?: () => void;
}

export const VirtualsView: React.FC<VirtualsViewProps> = ({ onBack }) => {
  return (
    <div className="mx-auto flex min-h-[55vh] w-full max-w-2xl items-center justify-center px-2 py-8">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-white/10 dark:bg-[#121824]">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-50 text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]">
          <Gamepad2 className="h-8 w-8" />
        </div>

        <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Updated Games coming soon 🔜
        </h1>

        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          We’re preparing the next set of games for NexusPro. Check back soon for updates.
        </p>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-[#00B4D8] px-5 text-xs font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Sportsbook</span>
          </button>
        )}
      </section>
    </div>
  );
};
