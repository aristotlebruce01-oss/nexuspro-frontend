import React, { useEffect, useState } from 'react';
import { Check, Copy, Share2, Ticket, Trash2, X } from 'lucide-react';
import { BetMode, BetSelection, BetTicket, CurrencyCode, StoredBookingCode } from '../types/betting';
import { CURRENCY_META, formatMoney, formatOdds, getAccaBonusPercent } from '../utils/format';

interface BetslipPanelProps {
  selections: BetSelection[];
  onRemoveSelection: (id: string) => void;
  onClearSelections: () => void;
  currency: CurrencyCode;
  balance: number;
  onPlaceBet: (
    mode: BetMode,
    stake: number
  ) => Promise<{ ok: boolean; ticket?: BetTicket; error?: string }>;
  onCreateBookingCode: () => Promise<string | null> | string | null;
  onLoadBookingCode: (code: string) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  savedBookingCodes: StoredBookingCode[];
  onCloseMobile?: () => void;
}

export const BetslipPanel: React.FC<BetslipPanelProps> = ({
  selections,
  onRemoveSelection,
  onClearSelections,
  currency,
  balance,
  onPlaceBet,
  onCreateBookingCode,
  onLoadBookingCode,
  savedBookingCodes,
  onCloseMobile,
}) => {
  const [panelTab, setPanelTab] = useState<'slip' | 'booking'>('slip');
  const [mode, setMode] = useState<BetMode>('multi');
  const [stakeInput, setStakeInput] = useState<string>(
    String(CURRENCY_META[currency].quickStakes[1])
  );

  useEffect(() => {
    setStakeInput(String(CURRENCY_META[currency].quickStakes[1]));
  }, [currency]);

  const [codeInput, setCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showMinStakeModal, setShowMinStakeModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [placingBet, setPlacingBet] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);

  const numericStake = Math.max(0, Number.parseFloat(stakeInput) || 0);
  const minStake = Number((200 * CURRENCY_META[currency].rateFromGHS).toFixed(2));
  const minStakeLabel =
    currency === 'GHS' ? 'GH₵ 200.00' : formatMoney(minStake, currency);

  const matchIdCounts = selections.reduce<Record<string, number>>((acc, s) => {
    acc[s.matchId] = (acc[s.matchId] || 0) + 1;
    return acc;
  }, {});
  const hasMatchConflict =
    mode === 'multi' && Object.values(matchIdCounts).some((count) => count > 1);

  const effectiveMode: BetMode = selections.length <= 1 ? 'single' : mode;
  const totalOdds =
    effectiveMode === 'multi'
      ? selections.reduce((prod, s) => prod * s.odds, 1)
      : selections.reduce((sum, s) => sum + s.odds, 0);

  const bonusPercent = effectiveMode === 'multi' ? getAccaBonusPercent(selections.length) : 0;
  const totalStake = effectiveMode === 'multi' ? numericStake : numericStake * selections.length;
  const baseWin =
    effectiveMode === 'multi'
      ? numericStake * totalOdds
      : selections.reduce((sum, s) => sum + numericStake * s.odds, 0);
  const bonusAmount = baseWin * (bonusPercent / 100);
  const potentialPayout = baseWin + bonusAmount;

  const handleSubmitBet = async () => {
    setErrorMsg(null);
    if (selections.length === 0 || placingBet) return;
    if (hasMatchConflict) {
      setErrorMsg(
        'Multi bets cannot combine multiple markets from the same match. Switch to Single or remove duplicate match.'
      );
      return;
    }
    if (numericStake < minStake) {
      setShowMinStakeModal(true);
      return;
    }
    if (totalStake > balance) {
      setErrorMsg('Insufficient balance. Tap Deposit to top up.');
      return;
    }

    setPlacingBet(true);
    try {
      const res = await onPlaceBet(effectiveMode, numericStake);
      if (res.ok && res.ticket) {
        setGeneratedCode(null);
        setShowBookingModal(false);
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setPlacingBet(false);
    }
  };

  const handleGenerateCode = async () => {
    if (bookingBusy || selections.length === 0) return;
    setErrorMsg(null);
    setBookingBusy(true);
    try {
      const code = await onCreateBookingCode();
      if (code) {
        setGeneratedCode(code);
        setCopiedCode(false);
        setShowBookingModal(true);
      }
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // visual ack fallback
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleLoadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const res = await onLoadBookingCode(codeInput.trim());
    setCodeFeedback(res);
    if (res.ok) {
      setCodeInput('');
      setPanelTab('slip');
    }
  };

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#121824]">
      <div className="flex items-center justify-between border-b border-slate-200 p-3 dark:border-white/10">
        <div className="flex flex-1 items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0F17]">
          <button
            type="button"
            onClick={() => setPanelTab('slip')}
            className={`flex-1 h-8 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              panelTab === 'slip'
                ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Slip ({selections.length})
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('booking')}
            className={`flex-1 h-8 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              panelTab === 'booking'
                ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Load Code
          </button>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close betslip"
            className="ml-2 flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden dark:border-white/10 dark:text-slate-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {panelTab === 'booking' ? (
        <div className="flex flex-1 flex-col gap-5 p-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Load a Booking Code</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Paste a shared NexusPro booking code to restore all picks instantly.
            </p>
            <form onSubmit={handleLoadSubmit} className="mt-3 flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="NP-EER15"
                className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#00B4D8] px-4 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] whitespace-nowrap cursor-pointer"
              >
                Load
              </button>
            </form>
            {codeFeedback && (
              <p
                className={`mt-2 text-xs font-semibold ${
                  codeFeedback.ok ? 'text-[#006B8F] dark:text-[#38BDF8]' : 'text-rose-500'
                }`}
              >
                {codeFeedback.message}
              </p>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-white/10">
            <h4 className="mb-2.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              Available Booking Codes
            </h4>
            <div className="flex flex-col gap-2">
              {savedBookingCodes.map((entry) => (
                <button
                  key={entry.code}
                  type="button"
                  onClick={async () => {
                    const res = await onLoadBookingCode(entry.code);
                    setCodeFeedback(res);
                    if (res.ok) setPanelTab('slip');
                  }}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition-colors hover:border-[#006B8F] dark:border-white/10 dark:bg-[#161E2E] dark:hover:border-[#00B4D8]/50 cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-mono-num text-xs font-bold text-[#006B8F] dark:text-[#38BDF8]">
                      {entry.code}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                      {entry.label}
                    </div>
                  </div>
                  <span className="font-mono-num text-xs text-slate-400 shrink-0">
                    {entry.selections.length} picks
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          {selections.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Ticket className="mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Your betslip is empty
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Tap any odds button or load a booking code to place your bet.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-white/8">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-[#0B0F17]">
                  <button
                    type="button"
                    onClick={() => setMode('single')}
                    className={`h-7 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${
                      effectiveMode === 'single'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1D273B] dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Single
                  </button>
                  <button
                    type="button"
                    disabled={selections.length < 2}
                    onClick={() => setMode('multi')}
                    className={`h-7 rounded-md px-2.5 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      effectiveMode === 'multi'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1D273B] dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Multi
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClearSelections}
                  className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>

              <div className="max-h-[340px] flex-1 overflow-y-auto divide-y divide-slate-200/80 px-4 dark:divide-white/8">
                {selections.map((sel) => (
                  <div key={sel.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {sel.isLive && (
                            <span className="font-mono-num font-bold text-[#E11D48]">LIVE</span>
                          )}
                          {sel.isBoosted && (
                            <span className="font-bold text-[#006B8F] dark:text-[#38BDF8]">
                              BOOST
                            </span>
                          )}
                          <span className="truncate">{sel.league}</span>
                        </div>
                        <div className="mt-0.5 truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                          {sel.matchTitle}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white">
                          {sel.outcomeLabel}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            · {sel.marketName}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-sm font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                          {formatOdds(sel.odds)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveSelection(sel.id)}
                          aria-label={`Remove ${sel.outcomeLabel}`}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/5 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {effectiveMode === 'multi' && (
                <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs dark:border-white/8 dark:bg-[#0E141F]">
                  {bonusPercent > 0 ? (
                    <div className="flex items-center justify-between font-semibold text-[#006B8F] dark:text-[#38BDF8]">
                      <span>Multi Bonus Active</span>
                      <span className="font-mono-num font-bold">+{bonusPercent}%</span>
                    </div>
                  ) : (
                    <div className="text-slate-500 dark:text-slate-400">
                      Add {3 - selections.length} more leg(s) for +3% Acca Bonus
                    </div>
                  )}
                </div>
              )}

              <div className="border-t border-slate-200 p-4 space-y-3 dark:border-white/10">
                <div className="grid grid-cols-4 gap-1.5">
                  {CURRENCY_META[currency].quickStakes.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setStakeInput(String(amt))}
                      className="h-8 rounded-lg border border-slate-200 bg-slate-50 font-mono-num text-xs font-semibold text-slate-700 hover:border-[#006B8F] hover:text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-300 dark:hover:text-white cursor-pointer"
                    >
                      {amt}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="stake-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {effectiveMode === 'single' && selections.length > 1
                      ? 'Stake per bet'
                      : 'Stake'}
                  </label>
                  <div className="relative w-36">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono-num text-xs font-semibold text-slate-400">
                      {CURRENCY_META[currency].symbol}
                    </span>
                    <input
                      id="stake-input"
                      type="number"
                      min="1"
                      step="any"
                      value={stakeInput}
                      onChange={(e) => setStakeInput(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-right font-mono-num text-sm font-bold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-slate-200 pt-2.5 text-xs dark:border-white/8">
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Total Odds</span>
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {formatOdds(totalOdds)}
                    </span>
                  </div>
                  {bonusPercent > 0 && (
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>Acca Bonus ({bonusPercent}%)</span>
                      <span className="font-mono-num font-bold text-[#006B8F] dark:text-[#38BDF8]">
                        +{formatMoney(bonusAmount, currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-extrabold text-slate-900 dark:text-white">
                    <span>Potential Payout</span>
                    <span className="font-mono-num text-[#006B8F] dark:text-[#38BDF8]">
                      {formatMoney(potentialPayout, currency)}
                    </span>
                  </div>
                </div>

                {hasMatchConflict && (
                  <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    Multiple selections from the same match cannot be combined in Multi mode.
                  </p>
                )}

                {errorMsg && (
                  <p className="rounded-lg bg-rose-50 p-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                    {errorMsg}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={bookingBusy}
                    onClick={handleGenerateCode}
                    title="Generate shareable booking code"
                    className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-white/10 dark:bg-[#161E2E] dark:text-slate-200 dark:hover:bg-white/10 whitespace-nowrap cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{bookingBusy ? '...' : 'Book'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={placingBet}
                    onClick={handleSubmitBet}
                    className="flex-1 h-11 rounded-lg bg-[#00B4D8] px-4 text-sm font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    {placingBet
                      ? 'Placing Bet...'
                      : `Place Bet · ${formatMoney(totalStake, currency)}`}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Small Booking Code Popup Box */}
      {showBookingModal && generatedCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setShowBookingModal(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#121824]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Booking Code
              </span>
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                aria-label="Close booking code popup"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#006B8F]/25 bg-sky-50/70 px-3.5 py-3 dark:border-[#00B4D8]/30 dark:bg-[#0B0F17]">
              <span className="font-mono-num text-lg font-extrabold tracking-wide text-[#006B8F] dark:text-[#38BDF8]">
                {generatedCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopyCode(generatedCode)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#006B8F] px-3 text-xs font-bold text-white hover:bg-[#005470] dark:bg-[#00B4D8] dark:text-[#061826] cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowBookingModal(false)}
              className="mt-4 h-10 w-full rounded-xl bg-slate-100 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Minimum Stake Modal (Hidden until Place Bet is tapped below GHS 200) */}
      {showMinStakeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setShowMinStakeModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                MINIMUM AMOUNT
              </span>
              <button
                type="button"
                onClick={() => setShowMinStakeModal(false)}
                aria-label="Close minimum stake notice"
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-3 text-xl font-extrabold tracking-tight text-slate-900">
              Minimum stake is {minStakeLabel}.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Please enter {minStakeLabel} or more to place this bet.
            </p>

            <button
              type="button"
              onClick={() => setShowMinStakeModal(false)}
              className="mt-5 h-12 w-full rounded-xl bg-[#16A34A] text-sm font-extrabold text-white transition-colors hover:bg-[#15803D] cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
