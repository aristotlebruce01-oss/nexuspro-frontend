import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { NewsArticle, StoredBookingCode } from '../types/betting';

export type InfoModalMode =
  | { type: 'load_code' }
  | { type: 'how_to_play' }
  | { type: 'terms' }
  | { type: 'privacy' }
  | { type: 'news'; article: NewsArticle }
  | null;

interface InfoModalProps {
  modal: InfoModalMode;
  onClose: () => void;
  savedBookingCodes: StoredBookingCode[];
  onLoadBookingCode: (code: string) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
}

export const InfoModal: React.FC<InfoModalProps> = ({
  modal,
  onClose,
  savedBookingCodes,
  onLoadBookingCode,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    setFeedback(null);
    setCodeInput('');
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  const title =
    modal.type === 'load_code'
      ? 'Load a Booking Code'
      : modal.type === 'how_to_play'
        ? 'How to Play on NexusPro'
        : modal.type === 'terms'
          ? 'Terms & Rules'
          : modal.type === 'privacy'
            ? 'Privacy Notice'
            : modal.article.source;

  const handleLoad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const res = await onLoadBookingCode(codeInput.trim());
    setFeedback(res);
    if (res.ok) {
      setTimeout(() => onClose(), 600);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#121824]"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 text-sm text-slate-600 dark:text-slate-300 space-y-4">
          {modal.type === 'load_code' && (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter a booking code to restore selections straight into your betslip.
              </p>
              <form onSubmit={handleLoad} className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. NP-EER15"
                  className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-bold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#00B4D8] px-4 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
                >
                  Load
                </button>
              </form>
              {feedback && (
                <p
                  className={`text-xs font-semibold ${
                    feedback.ok ? 'text-[#006B8F] dark:text-[#38BDF8]' : 'text-rose-500'
                  }`}
                >
                  {feedback.message}
                </p>
              )}
              <div className="border-t border-slate-200 pt-3 dark:border-white/10">
                <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Quick sample codes
                </div>
                <div className="space-y-1.5">
                  {savedBookingCodes.slice(0, 4).map((entry) => (
                    <button
                      key={entry.code}
                      type="button"
                      onClick={async () => {
                        const res = await onLoadBookingCode(entry.code);
                        setFeedback(res);
                        if (res.ok) setTimeout(() => onClose(), 500);
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-[#006B8F] dark:border-white/10 dark:bg-[#161E2E] cursor-pointer"
                    >
                      <div>
                        <span className="font-mono-num font-bold text-[#006B8F] dark:text-[#38BDF8]">
                          {entry.code}
                        </span>
                        <span className="ml-2 text-slate-600 dark:text-slate-300">
                          {entry.label}
                        </span>
                      </div>
                      <span className="font-mono-num text-slate-400">
                        {entry.selections.length} picks
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {modal.type === 'how_to_play' && (
            <ol className="list-decimal space-y-2.5 pl-4 text-xs leading-relaxed">
              <li>
                <strong className="text-slate-900 dark:text-white">Pick your fixtures:</strong>{' '}
                Tap any odds button (1, X, 2) or open extra markets on any match.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Build Single or Multi slips:</strong>{' '}
                Combine 3+ legs for automatic Accumulator Bonus boosts up to 30%.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Share or Load Codes:</strong>{' '}
                Generate a booking code from your betslip or load an existing code in one tap.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Cash Out Anytime:</strong>{' '}
                Visit My Bets to monitor live cashout offers or simulate instant match settlement.
              </li>
            </ol>
          )}

          {modal.type === 'terms' && (
            <p className="text-xs leading-relaxed">
              This sportsbook interface is a local interactive sandbox. All odds, virtual games,
              booking codes, and mobile-money wallet balances are simulated locally in your browser
              for adults aged 18 and over. No real-money wagers or payouts are processed.
            </p>
          )}

          {modal.type === 'privacy' && (
            <p className="text-xs leading-relaxed">
              Preferences such as your simulated wallet balance, currency selection, placed
              tickets, and saved booking codes are stored strictly in browser localStorage and never
              sent to external payment processors.
            </p>
          )}

          {modal.type === 'news' && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#006B8F] dark:text-[#38BDF8]">
                {modal.article.source} · {modal.article.timeAgo}
              </div>
              <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {modal.article.headline}
              </h4>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {modal.article.summary}
              </p>
              {modal.article.url && /^https?:\/\//i.test(modal.article.url) && (
                <div className="pt-1">
                  <a
                    href={modal.article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#006B8F] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#005978]"
                  >
                    Read full article on BBC Sport
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
