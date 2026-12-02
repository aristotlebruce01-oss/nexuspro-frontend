import React from 'react';
import { Lock } from 'lucide-react';
import { BetSelection, MatchEvent } from '../types/betting';
import { formatOdds } from '../utils/format';

interface StartingNextStripProps {
  matches: MatchEvent[];
  selections: BetSelection[];
  onToggleOutcome: (
    match: MatchEvent,
    marketId: string,
    marketName: string,
    outcomeId: string,
    outcomeLabel: string,
    odds: number
  ) => void;
  onOpenMarkets: (match: MatchEvent) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const StartingNextStrip: React.FC<StartingNextStripProps> = ({
  matches,
  selections,
  onToggleOutcome,
  onOpenMarkets,
}) => {
  if (matches.length === 0) return null;

  return (
    <section aria-label="Starting next matches" className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
          Starting next
        </h2>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-1 snap-x no-scrollbar">
        {matches.map((match) => {
          const outcomes = match.mainMarket.outcomes;
          const isOddsLocked = Boolean(
            match.isLive ||
              match.status === 'ht' ||
              match.status === 'paused' ||
              match.status === 'finished'
          );
          return (
            <div
              key={match.id}
              className="min-w-[292px] sm:min-w-[318px] snap-start rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-white/10 dark:bg-[#121824] shrink-0"
            >
              {/* League & Kickoff */}
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate font-medium">{match.league}</span>
                <span className="font-mono-num shrink-0">{match.kickoffLabel}</span>
              </div>

              {/* Teams Matchup */}
              <button
                type="button"
                onClick={() => onOpenMarkets(match)}
                className="my-3.5 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 text-center cursor-pointer group"
              >
                <div className="flex flex-col items-center gap-1.5 min-w-0">
                  {match.homeCrest ? (
                    <img
                      src={match.homeCrest}
                      alt={`${match.homeTeam} crest`}
                      className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-white/15 bg-white/5"
                    />
                  ) : (
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-extrabold text-white shadow-xs"
                      style={{ backgroundColor: match.homeBadgeColor ?? '#1E293B' }}
                    >
                      {getInitials(match.homeTeam)}
                    </span>
                  )}
                  <span className="w-full truncate text-xs font-bold text-slate-900 group-hover:text-[#006B8F] dark:text-white dark:group-hover:text-[#38BDF8]">
                    {match.homeTeam}
                  </span>
                </div>

                <span className="text-xs font-semibold text-slate-400">v</span>

                <div className="flex flex-col items-center gap-1.5 min-w-0">
                  {match.awayCrest ? (
                    <img
                      src={match.awayCrest}
                      alt={`${match.awayTeam} crest`}
                      className="h-8 w-8 rounded-full object-cover border border-slate-200 dark:border-white/15 bg-white/5"
                    />
                  ) : (
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-extrabold text-white shadow-xs"
                      style={{ backgroundColor: match.awayBadgeColor ?? '#334155' }}
                    >
                      {getInitials(match.awayTeam)}
                    </span>
                  )}
                  <span className="w-full truncate text-xs font-bold text-slate-900 group-hover:text-[#006B8F] dark:text-white dark:group-hover:text-[#38BDF8]">
                    {match.awayTeam}
                  </span>
                </div>
              </button>

              {/* 1 X 2 Odds Row */}
              <div
                className={`grid gap-2 ${
                  outcomes.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                }`}
              >
                {outcomes.map((outcome) => {
                  if (isOddsLocked) {
                    return (
                      <button
                        key={outcome.id}
                        type="button"
                        disabled
                        aria-label={`${outcome.label} locked (in-play)`}
                        className="flex h-10 items-center justify-center rounded-lg border border-slate-200/70 bg-[#F3F5F8] text-slate-400 dark:border-white/5 dark:bg-[#171E2E] dark:text-slate-500 cursor-not-allowed"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    );
                  }
                  const selId = `${match.id}__${match.mainMarket.id}__${outcome.id}`;
                  const isSelected = selections.some((s) => s.id === selId);
                  return (
                    <button
                      key={outcome.id}
                      type="button"
                      onClick={() =>
                        onToggleOutcome(
                          match,
                          match.mainMarket.id,
                          match.mainMarket.name,
                          outcome.id,
                          outcome.label,
                          outcome.odds
                        )
                      }
                      className={`flex h-10 items-center justify-between rounded-lg px-2.5 text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#00B4D8] text-[#061826] font-bold'
                          : 'bg-[#EEF2F6] text-slate-900 hover:bg-slate-200 dark:bg-[#1B2436] dark:text-slate-100 dark:hover:bg-[#243047]'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-medium ${
                          isSelected ? 'text-[#061826]/80' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {outcome.shortLabel}
                      </span>
                      <span className="font-mono-num font-bold">
                        {formatOdds(outcome.odds)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
