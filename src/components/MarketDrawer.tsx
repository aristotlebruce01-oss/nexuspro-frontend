import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Lock,
  Search,
  Star,
} from 'lucide-react';
import { BetSelection, MarketGroup, MatchEvent } from '../types/betting';
import { formatOdds } from '../utils/format';
import { ensureMatchMarkets } from '../utils/sportyMarkets';

interface MarketDrawerProps {
  match: MatchEvent | null;
  selections: BetSelection[];
  onClose: () => void;
  onToggleOutcome: (
    match: MatchEvent,
    marketId: string,
    marketName: string,
    outcomeId: string,
    outcomeLabel: string,
    odds: number
  ) => void;
}

type CategoryTabId =
  | 'all'
  | 'main'
  | 'goals'
  | 'half'
  | 'handicap'
  | 'corners'
  | 'bookings'
  | 'correct_score'
  | 'specials';

const CATEGORY_TABS: { id: CategoryTabId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'main', label: 'Main' },
  { id: 'goals', label: 'Goals' },
  { id: 'half', label: 'Half' },
  { id: 'handicap', label: 'Handicap' },
  { id: 'corners', label: 'Corners' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'correct_score', label: 'Correct Score' },
  { id: 'specials', label: 'Specials' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function formatSportLabel(sport: MatchEvent['sport']): string {
  if (sport === 'esports') return 'eSports';
  return sport.charAt(0).toUpperCase() + sport.slice(1);
}

export const MarketDrawer: React.FC<MarketDrawerProps> = ({
  match,
  selections,
  onClose,
  onToggleOutcome,
}) => {
  const [activeCategory, setActiveCategory] = useState<CategoryTabId>('all');
  const [marketQuery, setMarketQuery] = useState('');
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [showTracker, setShowTracker] = useState(false);
  const [collapsedMarkets, setCollapsedMarkets] = useState<Record<string, boolean>>({});
  const [favoriteMarketIds, setFavoriteMarketIds] = useState<string[]>([]);

  useEffect(() => {
    setActiveCategory('all');
    setMarketQuery('');
    setIsSearchVisible(false);
    setShowTracker(false);
    setCollapsedMarkets({});
  }, [match?.id]);

  useEffect(() => {
    if (!match) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [match, onClose]);

  const hydratedMatch = useMemo(() => (match ? ensureMatchMarkets(match) : null), [match]);

  const allMarkets: MarketGroup[] = useMemo(() => {
    if (!hydratedMatch) return [];
    return [hydratedMatch.mainMarket, ...hydratedMatch.extraMarkets];
  }, [hydratedMatch]);

  const availableCategories = useMemo(() => {
    const present = new Set(allMarkets.map((m) => m.category ?? 'main'));
    return CATEGORY_TABS.filter((tab) => tab.id === 'all' || present.has(tab.id));
  }, [allMarkets]);

  const filteredMarkets = useMemo(() => {
    const q = marketQuery.trim().toLowerCase();
    const list = allMarkets.filter((market) => {
      const cat = market.category ?? 'main';
      if (activeCategory !== 'all' && cat !== activeCategory) return false;
      if (q) {
        const hay = `${market.name} ${market.outcomes.map((o) => o.label).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (favoriteMarketIds.length === 0) return list;
    const favSet = new Set(favoriteMarketIds);
    return [...list].sort((a, b) => {
      const aFav = favSet.has(a.id) ? 0 : 1;
      const bFav = favSet.has(b.id) ? 0 : 1;
      return aFav - bFav;
    });
  }, [allMarkets, activeCategory, marketQuery, favoriteMarketIds]);

  const toggleMarketCollapse = (marketId: string) => {
    setCollapsedMarkets((prev) => ({
      ...prev,
      [marketId]: !prev[marketId],
    }));
  };

  const toggleFavoriteMarket = (marketId: string) => {
    setFavoriteMarketIds((prev) =>
      prev.includes(marketId) ? prev.filter((id) => id !== marketId) : [...prev, marketId]
    );
  };

  if (!hydratedMatch) return null;

  const isInPlayOrResult =
    hydratedMatch.isLive ||
    hydratedMatch.status === 'ht' ||
    hydratedMatch.status === 'paused' ||
    hydratedMatch.status === 'finished';

  const isBettingLocked = isInPlayOrResult;

  const statusHeading =
    hydratedMatch.status === 'finished' || hydratedMatch.matchPhase === 'finished'
      ? 'Full Time'
      : hydratedMatch.status === 'ht' || hydratedMatch.matchPhase === 'ht'
        ? 'Half Time'
        : hydratedMatch.status === 'paused'
          ? `Paused ${hydratedMatch.minute ?? ''}`.trim()
          : hydratedMatch.isLive
            ? `Live · ${hydratedMatch.minute ?? "1'"}`
            : hydratedMatch.dayBucket === 'today'
              ? 'Today'
              : hydratedMatch.dayBucket === 'tomorrow'
                ? 'Tomorrow'
                : 'Upcoming';

  const totalMarketsLabel =
    activeCategory === 'all' && !marketQuery.trim()
      ? hydratedMatch.totalMarketCount || allMarkets.length
      : filteredMarkets.length;

  return (
    <section
      aria-label={`${hydratedMatch.homeTeam} vs ${hydratedMatch.awayTeam} markets`}
      className="space-y-3 pb-4"
    >
      {/* Top Back Navigation Bar (Back Arrow instead of Close button) */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-white/10 dark:bg-[#121824]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to matches"
          className="group flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors group-hover:bg-[#006B8F] group-hover:text-white dark:bg-[#1B2436] dark:text-slate-200 dark:group-hover:bg-[#00B4D8] dark:group-hover:text-[#061826]">
            <ArrowLeft className="h-4 w-4" />
          </span>
          <span className="truncate text-xs font-semibold text-slate-600 group-hover:text-slate-900 dark:text-slate-300 dark:group-hover:text-white">
            {formatSportLabel(hydratedMatch.sport)} / {hydratedMatch.country} · {hydratedMatch.league}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsSearchVisible((v) => !v)}
          aria-label="Search match markets"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            isSearchVisible || marketQuery
              ? 'border-[#006B8F] bg-[#006B8F]/10 text-[#006B8F] dark:border-[#00B4D8] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]'
              : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Dark Match Scoreboard Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-b from-[#0E1726] to-[#131F31] text-white shadow-sm">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-5 sm:px-6 sm:py-6">
          {/* Home Team */}
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            {hydratedMatch.homeCrest ? (
              <img
                src={hydratedMatch.homeCrest}
                alt={`${hydratedMatch.homeTeam} crest`}
                className="h-11 w-11 sm:h-12 sm:w-12 rounded-full border border-white/15 bg-white/5 object-cover"
              />
            ) : (
              <span className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-white/15 bg-[#1B293E] font-display text-sm font-extrabold tracking-tight text-white">
                {getInitials(hydratedMatch.homeTeam)}
              </span>
            )}
            <span className="w-full truncate text-xs sm:text-sm font-bold text-white">
              {hydratedMatch.homeTeam}
            </span>
          </div>

          {/* Center Score or Kickoff */}
          <div className="flex flex-col items-center justify-center px-2 text-center">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                hydratedMatch.isLive
                  ? 'text-rose-400'
                  : hydratedMatch.status === 'ht' || hydratedMatch.status === 'paused'
                    ? 'text-amber-300'
                    : 'text-slate-400'
              }`}
            >
              {statusHeading}
            </span>
            {isInPlayOrResult ? (
              <div className="mt-1 font-mono-num text-2xl sm:text-3xl font-black tracking-wider text-white">
                {hydratedMatch.homeScore ?? 0} : {hydratedMatch.awayScore ?? 0}
              </div>
            ) : (
              <div className="mt-1 font-mono-num text-2xl sm:text-3xl font-black tracking-tight text-white">
                {hydratedMatch.kickoffLabel}
              </div>
            )}
          </div>

          {/* Away Team */}
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            {hydratedMatch.awayCrest ? (
              <img
                src={hydratedMatch.awayCrest}
                alt={`${hydratedMatch.awayTeam} crest`}
                className="h-11 w-11 sm:h-12 sm:w-12 rounded-full border border-white/15 bg-white/5 object-cover"
              />
            ) : (
              <span className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-white/15 bg-[#253349] font-display text-sm font-extrabold tracking-tight text-white">
                {getInitials(hydratedMatch.awayTeam)}
              </span>
            )}
            <span className="w-full truncate text-xs sm:text-sm font-bold text-white">
              {hydratedMatch.awayTeam}
            </span>
          </div>
        </div>

        {/* Live Availability & Tracker Strip */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#0A111C]/70 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                hydratedMatch.status === 'finished'
                  ? 'bg-slate-400'
                  : isBettingLocked
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
            />
            <span className="font-medium">
              {hydratedMatch.status === 'finished'
                ? 'Match completed — betting is closed'
                : isBettingLocked
                  ? 'In-play — betting is closed'
                  : 'Live In-Play Available'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowTracker((t) => !t)}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              showTracker
                ? 'bg-[#00B4D8]/20 text-[#38BDF8]'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Activity className="h-3.5 w-3.5 text-emerald-400" />
            <span>Tracker</span>
          </button>
        </div>

        {/* Expandable Inline Match Tracker Summary */}
        {showTracker && (
          <div className="border-t border-white/10 bg-[#080E18] px-4 py-3 text-xs text-slate-300">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-white/5 px-2 py-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">League</p>
                <p className="mt-0.5 truncate font-semibold text-white">{hydratedMatch.league}</p>
              </div>
              <div className="rounded-lg bg-white/5 px-2 py-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Status</p>
                <p className="mt-0.5 font-mono-num font-bold text-[#38BDF8]">{statusHeading}</p>
              </div>
              <div className="rounded-lg bg-white/5 px-2 py-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Markets</p>
                <p className="mt-0.5 font-mono-num font-bold text-white">
                  {hydratedMatch.totalMarketCount || allMarkets.length}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Expandable Search Input */}
      {isSearchVisible && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={marketQuery}
            onChange={(e) => setMarketQuery(e.target.value)}
            placeholder="Search markets (e.g. Over 2.5, GG/NG, Corners, HT/FT)..."
            autoFocus
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#121824] dark:text-white"
          />
        </div>
      )}

      {/* Horizontal Category Filter Bar */}
      <div className="border-b border-slate-200 bg-white px-2 rounded-t-xl dark:border-white/10 dark:bg-[#121824]">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {availableCategories.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`relative px-3.5 py-3 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#006B8F] dark:text-[#38BDF8]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#006B8F] dark:bg-[#38BDF8]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Markets Count Line */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono-num font-medium">{totalMarketsLabel} markets</span>
        {favoriteMarketIds.length > 0 && (
          <span className="text-[11px] font-semibold text-[#006B8F] dark:text-[#38BDF8]">
            {favoriteMarketIds.length} starred
          </span>
        )}
      </div>

      {/* Collapsible Market Accordion Cards */}
      <div className="space-y-2.5">
        {filteredMarkets.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-[#121824] dark:text-slate-400">
            No markets match &ldquo;{marketQuery}&rdquo;.
          </div>
        ) : (
          filteredMarkets.map((market) => {
            const isCollapsed = Boolean(collapsedMarkets[market.id]);
            const isFavorited = favoriteMarketIds.includes(market.id);
            const colsClass =
              market.outcomes.length === 2
                ? 'grid-cols-2'
                : market.outcomes.length === 4 || market.outcomes.length === 8
                  ? 'grid-cols-2 sm:grid-cols-4'
                  : 'grid-cols-3';

            return (
              <div
                key={market.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#121824]"
              >
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleMarketCollapse(market.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <h3 className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                      {market.name}
                    </h3>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFavoriteMarket(market.id)}
                    aria-label={isFavorited ? `Unstar ${market.name}` : `Star ${market.name}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        isFavorited ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                      }`}
                    />
                  </button>
                </div>

                {!isCollapsed && (
                  <div className={`grid gap-2 border-t border-slate-100 p-3 dark:border-white/5 ${colsClass}`}>
                    {market.outcomes.map((outcome) => {
                      if (isBettingLocked) {
                        return (
                          <button
                            key={outcome.id}
                            type="button"
                            disabled
                            aria-label={`${outcome.label} locked (in-play)`}
                            className="flex h-11 items-center justify-between rounded-lg border border-slate-200/70 bg-[#F3F5F8] px-3 text-slate-400 dark:border-white/5 dark:bg-[#171E2E] dark:text-slate-500 cursor-not-allowed"
                          >
                            <span className="truncate pr-1.5 text-xs font-medium">
                              {outcome.label}
                            </span>
                            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        );
                      }

                      const selId = `${hydratedMatch.id}__${market.id}__${outcome.id}`;
                      const isSelected = selections.some((s) => s.id === selId);
                      return (
                        <button
                          key={outcome.id}
                          type="button"
                          onClick={() =>
                            onToggleOutcome(
                              hydratedMatch,
                              market.id,
                              market.name,
                              outcome.id,
                              outcome.label,
                              outcome.odds
                            )
                          }
                          className={`flex h-11 items-center justify-between rounded-lg border px-3 transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#00B4D8] bg-[#00B4D8] text-[#061826]'
                              : 'border-slate-200/80 bg-[#F1F5F9] text-slate-800 hover:border-slate-300 hover:bg-slate-200 dark:border-white/10 dark:bg-[#192233] dark:text-slate-200 dark:hover:bg-[#222E44]'
                          }`}
                        >
                          <span className="truncate pr-1.5 text-xs font-medium">
                            {outcome.label}
                          </span>
                          <span
                            className={`font-mono-num shrink-0 text-xs font-extrabold ${
                              isSelected ? 'text-[#061826]' : 'text-slate-900 dark:text-[#38BDF8]'
                            }`}
                          >
                            {formatOdds(outcome.odds)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
