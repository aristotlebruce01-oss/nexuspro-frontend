import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, ShieldCheck, X } from 'lucide-react';
import { MatchEvent } from '../types/betting';

export interface VictoryCupModalData {
  match: MatchEvent;
  mode: 'match_finished' | 'ticket_verified';
  extraVerifyCodes?: string[];
  enteredCode?: string;
}

interface VictoryCupModalProps {
  data: VictoryCupModalData | null;
  onClose: () => void;
}

export const VictoryCupModal: React.FC<VictoryCupModalProps> = ({ data, onClose }) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    setCopiedCode(null);
  }, [data]);

  useEffect(() => {
    if (!data) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [data, onClose]);

  if (!data) return null;

  const { match, mode, extraVerifyCodes = [], enteredCode } = data;
  const codes = Array.from(
    new Set([match.verifyCode, ...extraVerifyCodes].filter((c): c is string => Boolean(c && c.trim())))
  );

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // clipboard fallback handled by visual indicator
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="victory-cup-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-amber-400/40 bg-[#0B0A07] text-white shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
      >
        {/* Subtle celebratory confetti accents around top edge */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden">
          <span className="absolute left-7 top-6 h-2.5 w-1.5 rotate-12 rounded-xs bg-amber-400/90" />
          <span className="absolute left-20 top-3 h-2 w-3.5 -rotate-24 rounded-xs bg-pink-500/85" />
          <span className="absolute right-24 top-4 h-3 w-1.5 rotate-20 rounded-xs bg-cyan-400/90" />
          <span className="absolute right-8 top-14 h-2 w-3 rotate-30 rounded-xs bg-emerald-400/80" />
          <span className="absolute left-12 top-24 h-2 w-3 -rotate-15 rounded-xs bg-pink-500/75" />
          <span className="absolute right-14 top-28 h-2.5 w-1.5 -rotate-20 rounded-xs bg-amber-300/85" />
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close congratulations dialog"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/8 text-slate-300 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative px-6 pb-6 pt-6 text-center">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.2em] text-amber-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              {mode === 'ticket_verified' ? 'NEXUSBET WINNER' : 'OFFICIAL FULL-TIME WIN'}
            </span>
          </div>

          <h2
            id="victory-cup-title"
            className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white"
          >
            {mode === 'ticket_verified'
              ? 'Congratulations! Ticket Verified'
              : 'Congratulations! Match Won'}
          </h2>
          <p className="mt-1 text-xs font-medium text-amber-100/75">
            {mode === 'ticket_verified'
              ? `Your ticket${enteredCode ? ` (${enteredCode})` : ''} has been verified as a winning match.`
              : 'Match finished at the exact target score.'}
          </p>

          {/* Exact Nexus Bet Congratulations Cup */}
          <div className="relative mx-auto my-4 flex h-48 w-48 items-center justify-center">
            <div className="pointer-events-none absolute inset-2 rounded-full bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.28)_0%,rgba(245,158,11,0.06)_52%,transparent_75%)]" />
            <img
              src="/assets/nexuspro-congratulations-cup.png"
              alt="Nexus Bet Congratulations Cup"
              className="relative h-44 w-44 object-contain select-none drop-shadow-[0_8px_24px_rgba(245,158,11,0.24)]"
            />
          </div>

          {/* Verify Codes right below the Congratulations Cup */}
          {codes.length > 0 && (
            <div className="mb-4 space-y-2 text-left">
              {codes.map((code) => (
                <div
                  key={code}
                  className="flex items-center justify-between rounded-2xl border border-amber-400/25 bg-[#050504] px-4 py-3"
                >
                  <div>
                    <div className="text-[10px] font-bold tracking-[0.18em] text-amber-200/70">
                      VERIFY CODE
                    </div>
                    <div className="mt-0.5 font-mono-num text-base font-extrabold tracking-widest text-amber-200">
                      {code}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(code)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/20 cursor-pointer"
                  >
                    {copiedCode === code ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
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
              ))}
              <p className="text-center text-[11px] text-amber-100/60">
                Enter this verify code in the Verify Ticket box on the main screen anytime to
                confirm the winning match.
              </p>
            </div>
          )}

          {/* Match Summary & Score */}
          <div className="rounded-2xl border border-amber-400/20 bg-white/[0.03] px-4 py-3.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-100/65">
              <span>{match.league} · FT</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>WON</span>
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2 text-left">
                {match.homeCrest && (
                  <img
                    src={match.homeCrest}
                    alt={`${match.homeTeam} crest`}
                    className="h-6 w-6 shrink-0 rounded-full border border-white/15 object-cover"
                  />
                )}
                <span className="truncate text-sm font-bold text-white">
                  {match.homeTeam}
                </span>
              </div>

              <div className="shrink-0 font-mono-num text-xl font-extrabold text-amber-400">
                {match.homeScore ?? 0} : {match.awayScore ?? 0}
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                <span className="truncate text-sm font-bold text-white">
                  {match.awayTeam}
                </span>
                {match.awayCrest && (
                  <img
                    src={match.awayCrest}
                    alt={`${match.awayTeam} crest`}
                    className="h-6 w-6 shrink-0 rounded-full border border-white/15 object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-5 h-11 w-full rounded-xl bg-[#00B4D8] px-4 text-sm font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
