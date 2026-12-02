import React, { useState } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { BetSelection, CurrencyCode, MarketGroup, MatchEvent, SportId } from '../types/betting';
import { formatOdds } from '../utils/format';
import { ensureMatchMarkets } from '../utils/sportyMarkets';

export type BoardFilter = 'all' | 'live' | 'today' | 'tomorrow' | 'boosted';
export type QuickMarketId = '1x2' | 'double_chance' | 'ou_25' | 'gg_ng' | 'dnb';

interface MatchListProps {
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
  boardFilter: BoardFilter;
  onBoardFilterChange: (f: BoardFilter) => void;
  selectedSport: SportId;
  onSelectSport: (s: SportId) => void;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  onResetFilters: () => void;
  hideFilterStrip?: boolean;
  sectionTitle?: string;
}

const SPORTS_TABS: { id: SportId; label: string }[] = [
  { id: 'all', label: 'All Sports' },
  { id: 'football', label: 'Football' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'tennis', label: 'Tennis' },
  { id: 'esports', label: 'eSports' },
];

const BOARD_FILTERS: { id: BoardFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Live' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'boosted', label: 'Boosted' },
];

const QUICK_MARKETS: { id: QuickMarketId; label: string; cols: string[] }[] = [
  { id: '1x2', label: '1X2', cols: ['1', 'X', '2'] },
  { id: 'double_chance', label: 'Double Chance', cols: ['1X', '12', 'X2'] },
  { id: 'ou_25', label: 'O/U 2.5', cols: ['Over 2.5', 'Under 2.5'] },
  { id: 'gg_ng', label: 'GG/NG', cols: ['GG', 'NG'] },
  { id: 'dnb', label: 'DNB', cols: ['1', '2'] },
];

function resolveDisplayMarket(match: MatchEvent, quickMarket: QuickMarketId): MarketGroup {
  const hydrated = ensureMatchMarkets(match);
  if (quickMarket === '1x2' || hydrated.sport !== 'football') {
    return hydrated.mainMarket;
  }
  return (
    hydrated.extraMarkets.find((m) => m.id === quickMarket) ?? hydrated.mainMarket
  );
}

export const MatchList: React.FC<MatchListProps> = ({
  matches,
  selections,
  onToggleOutcome,
  onOpenMarkets,
  boardFilter,
  onBoardFilterChange,
  selectedSport,
  onSelectSport,
  currency,
  onCurrencyChange,
  onResetFilters,
  hideFilterStrip = false,
  sectionTitle,
}) => {
  const [quickMarket, setQuickMarket] = useState<QuickMarketId>('1x2');

  const activeSportLabel =
    sectionTitle ??
    (selectedSport === 'all'
      ? 'Football & Sports'
      : SPORTS_TABS.find((s) => s.id === selectedSport)?.label ?? 'Football');

  const activeQuickMeta = QUICK_MARKETS.find((q) => q.id === quickMarket) ?? QUICK_MARKETS[0];
  const showQuickMarketTabs = selectedSport === 'football' || selectedSport === 'all';

  return (
    <section className="space-y-3">
      {/* Header Row matching "Football   241 events" */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
          {activeSportLabel}
        </h2>

        <div className="flex items-center gap-3">
          <select
            aria-label="Currency"
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-semibold text-slate-700 focus:outline-none dark:border-white/10 dark:bg-[#121824] dark:text-slate-200 cursor-pointer"
          >
            <option value="GHS">GHS</option>
            <option value="NGN">NGN</option>
            <option value="KES">KES</option>
            <option value="USD">USD</option>
          </select>
          <span className="font-mono-num text-xs font-medium text-slate-500 dark:text-slate-400">
            {matches.length} events
          </span>
        </div>
      </div>

      {/* Filter Strip: All | Live | Today | Tomorrow | Boosted */}
      {!hideFilterStrip && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#121824] no-scrollbar">
            {BOARD_FILTERS.map((item) => {
              const isActive = boardFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onBoardFilterChange(item.id)}
                  className={`h-8 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Mobile/Compact Sport Selector */}
          <div className="flex lg:hidden items-center gap-1 overflow-x-auto no-scrollbar">
            {SPORTS_TABS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSport(s.id)}
                className={`h-8 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedSport === s.id
                    ? 'bg-slate-900 text-white dark:bg-white/15 dark:text-white'
                    : 'bg-white text-slate-600 border border-slate-200 dark:bg-[#121824] dark:border-white/10 dark:text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SportyBet Quick Market Switcher (1X2 | Double Chance | O/U 2.5 | GG/NG | DNB) */}
      {showQuickMarketTabs && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {QUICK_MARKETS.map((qm) => {
            const active = quickMarket === qm.id;
            return (
              <button
                key={qm.id}
                type="button"
                onClick={() => setQuickMarket(qm.id)}
                className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white/15 dark:text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-[#121824] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {qm.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Fixture Card List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#121824]">
        {/* Desktop Table Header */}
        <div className="hidden sm:grid grid-cols-[1fr_258px_68px] items-center gap-4 border-b border-slate-200/80 px-4 py-2.5 text-xs font-semibold text-slate-500 dark:border-white/8 dark:text-slate-400">
          <span>Match &amp; League</span>
          <div
            className={`grid gap-2 text-center ${
              activeQuickMeta.cols.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
            }`}
          >
            {activeQuickMeta.cols.map((col) => (
              <span key={col}>{col}</span>
            ))}
          </div>
          <span className="text-right">More</span>
        </div>

        {matches.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 px-6 text-center">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              No matching fixtures found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Try resetting your sport or schedule filter to view all upcoming games.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-2 h-9 rounded-lg bg-[#006B8F] px-4 text-xs font-bold text-white hover:bg-[#005470] dark:bg-[#00B4D8] dark:text-[#061826] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-white/8">
            {matches.map((match) => {
              const hydratedMatch = ensureMatchMarkets(match);
              const displayMarket = resolveDisplayMarket(hydratedMatch, quickMarket);
              const outcomes = displayMarket.outcomes;
              const isOddsLocked = Boolean(
                match.isLive ||
                  match.status === 'ht' ||
                  match.status === 'paused' ||
                  match.status === 'finished'
              );
              return (
                <div
                  key={match.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02] sm:grid sm:grid-cols-[1fr_258px_68px] sm:items-center sm:gap-4"
                >
                  {/* Match Details */}
                  <button
                    type="button"
                    onClick={() => onOpenMarkets(hydratedMatch)}
                    className="group min-w-0 w-full text-left cursor-pointer"
                  >
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {match.status === 'ht' || match.matchPhase === 'ht' ? (
                        <span className="font-mono-num font-bold text-[#E11D48]">
                          HT
                        </span>
                      ) : match.status === 'paused' ? (
                        <span className="font-mono-num font-bold text-amber-600 dark:text-amber-400">
                          PAUSED {match.minute ?? ''}
                        </span>
                      ) : match.isLive ? (
                        <span className="font-mono-num font-bold text-[#E11D48]">
                          LIVE {match.minute ?? "1'"}
                        </span>
                      ) : (
                        <span className="font-mono-num">{match.kickoffLabel}</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-medium">{match.league}</span>
                      <span aria-hidden="true">·</span>
                      <span>{match.country}</span>
                    </div>

                    <div className="flex w-full items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          {match.homeCrest && (
                            <img
                              src={match.homeCrest}
                              alt={`${match.homeTeam} crest`}
                              className="h-4.5 w-4.5 shrink-0 rounded-full object-cover border border-slate-200 dark:border-white/15"
                            />
                          )}
                          <span className="truncate text-sm font-bold text-slate-900 group-hover:text-[#006B8F] dark:text-slate-100 dark:group-hover:text-[#38BDF8] transition-colors">
                            {match.homeTeam}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          {match.awayCrest && (
                            <img
                              src={match.awayCrest}
                              alt={`${match.awayTeam} crest`}
                              className="h-4.5 w-4.5 shrink-0 rounded-full object-cover border border-slate-200 dark:border-white/15"
                            />
                          )}
                          <span className="truncate text-sm font-bold text-slate-900 group-hover:text-[#006B8F] dark:text-slate-100 dark:group-hover:text-[#38BDF8] transition-colors">
                            {match.awayTeam}
                          </span>
                        </div>
                      </div>

                      {(match.isLive ||
                        match.status === 'paused' ||
                        match.status === 'ht' ||
                        match.matchPhase === 'ht') && (
                        <div className="flex flex-col items-end font-mono-num text-sm font-extrabold text-[#006B8F] dark:text-[#38BDF8] shrink-0 space-y-0.5">
                          <span>{match.homeScore ?? 0}</span>
                          <span>{match.awayScore ?? 0}</span>
                        </div>
                      )}
                    </div>
                  </button>

                  {/* Odds Buttons */}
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
                            title="In-play odds locked"
                            className="flex h-11 items-center justify-center rounded-lg border border-slate-200/70 bg-[#F3F5F8] text-slate-400 dark:border-white/5 dark:bg-[#171E2E] dark:text-slate-500 cursor-not-allowed"
                          >
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        );
                      }

                      const selId = `${match.id}__${displayMarket.id}__${outcome.id}`;
                      const isSelected = selections.some((s) => s.id === selId);
                      const wentUp =
                        outcome.previousOdds !== undefined && outcome.odds > outcome.previousOdds;
                      const wentDown =
                        outcome.previousOdds !== undefined && outcome.odds < outcome.previousOdds;

                      return (
                        <button
                          key={outcome.id}
                          type="button"
                          onClick={() =>
                            onToggleOutcome(
                              hydratedMatch,
                              displayMarket.id,
                              displayMarket.name,
                              outcome.id,
                              outcome.label,
                              outcome.odds
                            )
                          }
                          className={`flex h-11 items-center justify-between rounded-lg px-2.5 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#00B4D8] text-[#061826] font-extrabold shadow-xs'
                              : 'bg-[#EEF2F6] text-slate-900 hover:bg-slate-200 dark:bg-[#1B2436] dark:text-slate-100 dark:hover:bg-[#243047]'
                          }`}
                        >
                          <span
                            className={`text-[11px] font-medium truncate pr-1 ${
                              isSelected
                                ? 'text-[#061826]/80'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {outcome.shortLabel}
                          </span>
                          <span
                            className={`font-mono-num text-xs font-bold shrink-0 ${
                              isSelected
                                ? 'text-[#061826]'
                                : wentUp
                                  ? 'text-[#006B8F] dark:text-[#38BDF8]'
                                  : wentDown
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {formatOdds(outcome.odds)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* +Markets Button */}
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenMarkets(hydratedMatch)}
                      className="flex h-10 items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono-num text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-white/10 dark:bg-[#161E2E] dark:text-slate-300 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>+{hydratedMatch.totalMarketCount}</span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
