import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  Trash2,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { BetTicket, CurrencyCode, MatchEvent } from '../types/betting';
import { formatMoney, formatOdds } from '../utils/format';
import {
  computeLiveAccessibleOdds,
  evaluateTicketCashoutAndLock,
} from '../utils/ticketLiveEngine';

interface MyBetsViewProps {
  tickets: BetTicket[];
  matches: MatchEvent[];
  currency: CurrencyCode;
  onCashoutTicket: (ticketId: string) => Promise<void> | void;
  onDeleteTicket: (ticketId: string) => Promise<void> | void;
  onClearHistory: () => Promise<void> | void;
  onLoadBookingCode: (
    code: string
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  onOpenMatchMarkets?: (match: MatchEvent) => void;
  initialPrimaryTab?: 'open' | 'history';
}

type PrimaryTab = 'open' | 'history';
type OpenFilter = 'all' | 'cashout' | 'live';
type HistoryFilter = 'all' | 'won' | 'lost' | 'cashed_out';

const OPEN_FILTERS: { id: OpenFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'cashout', label: 'Cash out available' },
  { id: 'live', label: 'Live' },
];

export const MyBetsView: React.FC<MyBetsViewProps> = ({
  tickets,
  matches,
  currency: _currency,
  onCashoutTicket,
  onDeleteTicket,
  onClearHistory,
  onLoadBookingCode,
  onOpenMatchMarkets,
  initialPrimaryTab = 'open',
}) => {
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>(initialPrimaryTab);
  const [openFilter, setOpenFilter] = useState<OpenFilter>('all');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cashingOutId, setCashingOutId] = useState<string | null>(null);

  useEffect(() => {
    setPrimaryTab(initialPrimaryTab);
  }, [initialPrimaryTab]);

  const openTickets = useMemo(() => tickets.filter((t) => t.status === 'open'), [tickets]);
  const settledTickets = useMemo(() => tickets.filter((t) => t.status !== 'open'), [tickets]);

  const historyCounts = useMemo(
    () => ({
      all: settledTickets.length,
      won: settledTickets.filter((t) => t.status === 'won').length,
      lost: settledTickets.filter((t) => t.status === 'lost').length,
      cashed_out: settledTickets.filter((t) => t.status === 'cashed_out').length,
    }),
    [settledTickets]
  );

  const historyFilters: { id: HistoryFilter; label: string }[] = [
    { id: 'all', label: `All (${historyCounts.all})` },
    { id: 'won', label: `Won (${historyCounts.won})` },
    { id: 'lost', label: `Lost (${historyCounts.lost})` },
    { id: 'cashed_out', label: `Cashed out (${historyCounts.cashed_out})` },
  ];

  const visibleTickets = useMemo(() => {
    if (primaryTab === 'open') {
      if (openFilter === 'cashout') {
        return openTickets.filter((t) => {
          const liveEval = evaluateTicketCashoutAndLock(t, matches);
          return !liveEval.cashoutLocked && liveEval.cashoutOffer > 0;
        });
      }
      if (openFilter === 'live') {
        return openTickets.filter((t) =>
          t.selections.some((s) => {
            const m = matches.find((item) => item.id === s.matchId);
            return m ? m.isLive || m.status === 'live' || m.status === 'ht' : s.isLive;
          })
        );
      }
      return openTickets;
    }

    if (historyFilter === 'all') return settledTickets;
    return settledTickets.filter((t) => t.status === historyFilter);
  }, [primaryTab, openFilter, historyFilter, openTickets, settledTickets, matches]);

  const handleCopy = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // visual ack fallback
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 min-h-[56vh]">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        {primaryTab === 'open' ? 'My bets' : 'Bet History'}
      </h1>

      {/* Primary Underline Tabs: Open (N) | History (M) */}
      <div className="flex items-center border-b border-slate-200 dark:border-white/10">
        <button
          type="button"
          onClick={() => setPrimaryTab('open')}
          className={`relative px-5 pb-3 pt-1 text-sm whitespace-nowrap transition-colors cursor-pointer ${
            primaryTab === 'open'
              ? 'font-extrabold text-slate-900 dark:text-white'
              : 'font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <span>Open ({openTickets.length})</span>
          {primaryTab === 'open' && (
            <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t bg-[#006B8F] dark:bg-[#00B4D8]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setPrimaryTab('history')}
          className={`relative px-5 pb-3 pt-1 text-sm whitespace-nowrap transition-colors cursor-pointer ${
            primaryTab === 'history'
              ? 'font-extrabold text-slate-900 dark:text-white'
              : 'font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <span>History ({settledTickets.length})</span>
          {primaryTab === 'history' && (
            <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t bg-[#006B8F] dark:bg-[#00B4D8]" />
          )}
        </button>
      </div>

      {/* Sub-filter Segmented Bar + Clear History */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#121824]">
          {primaryTab === 'open'
            ? OPEN_FILTERS.map((f) => {
                const active = openFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOpenFilter(f.id)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                        : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })
            : historyFilters.map((f) => {
                const active = historyFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryFilter(f.id)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                        : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
        </div>

        {primaryTab === 'history' && settledTickets.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* Empty State or Ticket Cards */}
      {visibleTickets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] px-6 py-12 text-center dark:border-white/10 dark:bg-[#121824]">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {primaryTab === 'open' ? 'No open bets here.' : 'No tickets here yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleTickets.map((ticket) => {
            const cashoutEval =
              ticket.status === 'open'
                ? evaluateTicketCashoutAndLock(ticket, matches)
                : {
                    cashoutOffer: ticket.settledPayout ?? ticket.cashoutOffer,
                    cashoutLocked: true,
                    cashoutLockReason: undefined,
                  };

            return (
              <div
                key={ticket.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#121824]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/8">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {ticket.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{ticket.mode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ticket.placedAt}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(ticket.bookingCode, ticket.id)}
                      className="inline-flex items-center gap-1 font-mono-num font-bold text-[#006B8F] hover:underline dark:text-[#38BDF8] cursor-pointer"
                    >
                      <span>{ticket.bookingCode}</span>
                      <Copy className="h-3 w-3" />
                      {copiedId === ticket.id && (
                        <span className="text-[11px] text-[#006B8F] dark:text-[#38BDF8]">
                          Copied
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {ticket.status === 'open' && (
                      <span className="flex items-center gap-1 text-amber-600 dark:text-amber-300">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </span>
                    )}
                    {ticket.status === 'won' && (
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Won</span>
                      </span>
                    )}
                    {ticket.status === 'cashed_out' && (
                      <span className="flex items-center gap-1 text-sky-600 dark:text-sky-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Cashed out</span>
                      </span>
                    )}
                    {ticket.status === 'lost' && (
                      <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Lost</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Selections with Live Score & Accessible Dynamic Odds */}
                <div className="divide-y divide-slate-200/80 py-2 dark:divide-white/8">
                  {ticket.selections.map((sel) => {
                    const liveMatch = matches.find((m) => m.id === sel.matchId);
                    const liveOddsInfo = computeLiveAccessibleOdds(sel, liveMatch);
                    const isMatchStarted =
                      Boolean(liveMatch) &&
                      (liveMatch!.isLive ||
                        liveMatch!.status === 'live' ||
                        liveMatch!.status === 'ht' ||
                        liveMatch!.status === 'paused' ||
                        liveMatch!.status === 'finished');

                    return (
                      <div
                        key={sel.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          {ticket.status === 'won' && (
                            <span
                              title="Match Won"
                              aria-label="Won"
                              className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs"
                            >
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900 dark:text-white">
                              <span>{sel.outcomeLabel}</span>
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                · {sel.marketName}
                              </span>
                              {isMatchStarted && liveMatch && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-slate-800 dark:bg-white/10 dark:text-amber-300">
                                  {liveMatch.homeScore ?? 0} : {liveMatch.awayScore ?? 0} ·{' '}
                                  {liveMatch.status === 'ht' || liveMatch.matchPhase === 'ht'
                                    ? 'HT'
                                    : liveMatch.status === 'finished' ||
                                        liveMatch.matchPhase === 'finished'
                                      ? 'FT'
                                      : (liveMatch.minute ?? "1'")}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                              <span className="truncate">
                                {sel.matchTitle} · {sel.league}
                              </span>
                              {liveMatch && onOpenMatchMarkets && ticket.status === 'open' && (
                                <button
                                  type="button"
                                  onClick={() => onOpenMatchMarkets(liveMatch)}
                                  className="text-[11px] font-bold text-[#006B8F] hover:underline dark:text-[#38BDF8] cursor-pointer"
                                >
                                  View Match Odds
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          {ticket.status === 'open' && isMatchStarted ? (
                            <div className="text-right">
                              <div className="flex items-center justify-end gap-1 font-mono-num font-extrabold">
                                <span className="text-[11px] font-medium text-slate-400 line-through">
                                  {formatOdds(sel.odds)}
                                </span>
                                {liveOddsInfo.trend === 'down' ? (
                                  <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                                    <ArrowDownRight className="h-3.5 w-3.5" />
                                    <span>{formatOdds(liveOddsInfo.liveOdds)}</span>
                                  </span>
                                ) : liveOddsInfo.trend === 'up' ? (
                                  <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                    <span>{formatOdds(liveOddsInfo.liveOdds)}</span>
                                  </span>
                                ) : (
                                  <span className="text-[#006B8F] dark:text-[#38BDF8]">
                                    {formatOdds(liveOddsInfo.liveOdds)}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                {liveOddsInfo.direction === 'favorable'
                                  ? 'Going your way · Odds ↓'
                                  : liveOddsInfo.direction === 'unfavorable'
                                    ? 'Against pick · Odds ↑'
                                    : 'Live odds'}
                              </div>
                            </div>
                          ) : (
                            <span className="font-mono-num font-bold text-[#006B8F] dark:text-[#38BDF8]">
                              {formatOdds(sel.odds)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Cashout Bar directly below staked match(es) for Open Bets */}
                {ticket.status === 'open' && (
                  <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-white/10 dark:bg-[#0B0F17]">
                    {cashoutEval.cashoutLocked ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-300">
                          <Lock className="h-4 w-4 shrink-0" />
                          <span>Cashout Unavailable</span>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {cashoutEval.cashoutLockReason ??
                            "Locked automatically from 60' until match ends"}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs">
                          <TrendingUp className="h-4 w-4 text-[#006B8F] dark:text-[#38BDF8]" />
                          <div>
                            <span className="font-bold text-slate-700 dark:text-slate-200">
                              Live Cashout:{' '}
                            </span>
                            <span className="font-mono-num font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                              {formatMoney(cashoutEval.cashoutOffer, ticket.currency)}
                            </span>
                            {cashoutEval.cashoutOffer > ticket.stake && (
                              <span className="ml-1.5 font-mono-num text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                (+
                                {formatMoney(
                                  cashoutEval.cashoutOffer - ticket.stake,
                                  ticket.currency
                                )}
                                )
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={cashingOutId === ticket.id}
                          onClick={async () => {
                            if (cashingOutId === ticket.id) return;
                            setCashingOutId(ticket.id);
                            try {
                              await onCashoutTicket(ticket.id);
                            } finally {
                              setCashingOutId(null);
                            }
                          }}
                          className="h-8 rounded-lg bg-[#00B4D8] px-3.5 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] disabled:opacity-60 cursor-pointer"
                        >
                          {cashingOutId === ticket.id
                            ? 'Cashing Out...'
                            : `Cash Out · ${formatMoney(cashoutEval.cashoutOffer, ticket.currency)}`}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-3 dark:border-white/8">
                  <div className="flex flex-wrap items-center gap-5 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">Stake: </span>
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {formatMoney(ticket.stake, ticket.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">Total Odds: </span>
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {formatOdds(ticket.totalOdds)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">
                        {ticket.status === 'won' || ticket.status === 'cashed_out'
                          ? 'Total Return: '
                          : 'Potential Win: '}
                      </span>
                      <span className="font-mono-num font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                        {formatMoney(
                          ticket.settledPayout ?? ticket.potentialPayout,
                          ticket.currency
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadBookingCode(ticket.bookingCode)}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-300 dark:hover:text-white cursor-pointer"
                    >
                      Re-Bet Slip
                    </button>

                    {ticket.status !== 'open' && (
                      <button
                        type="button"
                        onClick={() => onDeleteTicket(ticket.id)}
                        aria-label={`Delete ticket ${ticket.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
