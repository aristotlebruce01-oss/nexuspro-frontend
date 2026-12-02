import React from 'react';
import { Lock, Zap } from 'lucide-react';
import { BetSelection, BoostedSpecial, MatchEvent } from '../types/betting';
import { formatOdds } from '../utils/format';

interface BoostedOddsStripProps {
  specials: BoostedSpecial[];
  matches?: MatchEvent[];
  selections: BetSelection[];
  onToggleBoosted: (special: BoostedSpecial) => void;
  expanded?: boolean;
}

export const BoostedOddsStrip: React.FC<BoostedOddsStripProps> = ({
  specials,
  matches = [],
  selections,
  onToggleBoosted,
  expanded = false,
}) => {
  return (
    <section
      aria-label="Boosted Odds"
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#121824]"
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Zap className="h-4.5 w-4.5 text-[#006B8F] dark:text-[#38BDF8]" />
          <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
            Daily Boosted Odds
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Enhanced specials
        </span>
      </div>

      <div
        className={`grid gap-3 ${
          expanded ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
        }`}
      >
        {specials.map((item) => {
          const selectionId = `boost__${item.id}`;
          const isSelected = selections.some((s) => s.id === selectionId);
          const linkedMatch = matches.find((m) => m.id === item.matchId);
          const isLocked = Boolean(
            linkedMatch &&
              (linkedMatch.isLive ||
                linkedMatch.status === 'ht' ||
                linkedMatch.status === 'paused' ||
                linkedMatch.status === 'finished')
          );
          return (
            <button
              key={item.id}
              type="button"
              disabled={isLocked}
              onClick={() => {
                if (!isLocked) onToggleBoosted(item);
              }}
              className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors ${
                isLocked
                  ? 'border-slate-200/70 bg-[#F3F5F8] text-slate-400 dark:border-white/5 dark:bg-[#171E2E] dark:text-slate-500 cursor-not-allowed'
                  : isSelected
                    ? 'border-[#00B4D8] bg-[#00B4D8]/20 dark:bg-[#00B4D8]/15 cursor-pointer'
                    : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300 dark:border-white/10 dark:bg-[#161E2E] dark:hover:border-white/20 cursor-pointer'
              }`}
            >
              <div>
                <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{item.league}</span>
                  <span aria-hidden="true">·</span>
                  <span>{isLocked ? 'In-play locked' : `Ends ${item.expiresIn}`}</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</div>
                <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {item.selectionLabel}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-200/80 pt-2.5 dark:border-white/8">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isLocked ? 'Betting closed' : isSelected ? 'In slip' : 'Add pick'}
                </span>
                {isLocked ? (
                  <Lock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                ) : (
                  <div className="flex items-center gap-2 font-mono-num">
                    <span className="text-xs text-slate-400 line-through">
                      {formatOdds(item.standardOdds)}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-extrabold ${
                        isSelected
                          ? 'bg-[#00B4D8] text-[#061826]'
                          : 'bg-[#006B8F] text-white group-hover:bg-[#005470] dark:bg-[#00B4D8] dark:text-[#061826]'
                      }`}
                    >
                      {formatOdds(item.boostedOdds)}
                    </span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
