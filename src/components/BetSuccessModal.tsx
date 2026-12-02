import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { BetTicket, CurrencyCode } from '../types/betting';
import { CURRENCY_META } from '../utils/format';

interface BetSuccessModalProps {
  ticket: BetTicket | null;
  onClose: () => void;
  onOpenBets: () => void;
}

function formatReceiptMoney(amount: number, currency: CurrencyCode): string {
  const symbol = currency === 'GHS' ? '₵' : CURRENCY_META[currency].symbol;
  return `${symbol}${amount.toFixed(2)}`;
}

export const BetSuccessModal: React.FC<BetSuccessModalProps> = ({
  ticket,
  onClose,
  onOpenBets,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    setCopiedCode(false);
  }, [ticket]);

  useEffect(() => {
    if (!ticket) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [ticket, onClose]);

  if (!ticket) return null;

  const baseWin =
    ticket.bonusPercent > 0
      ? ticket.potentialPayout / (1 + ticket.bonusPercent / 100)
      : ticket.potentialPayout;
  const bonusAmount = Math.max(0, Number((ticket.potentialPayout - baseWin).toFixed(2)));
  const betTypeLabel = ticket.mode === 'multi' ? 'Multiple' : 'Single';

  const handleCopyBookingCode = async () => {
    try {
      await navigator.clipboard.writeText(ticket.bookingCode);
    } catch {
      // clipboard fallback
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bet-success-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-t-[28px] bg-white px-5 pb-6 pt-6 text-slate-900 shadow-[0_-12px_40px_rgba(0,0,0,0.25)] sm:rounded-[28px] sm:shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close confirmation"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto mt-2 flex h-16 w-16 items-center justify-center rounded-full bg-[#00B86B] text-white shadow-[0_8px_20px_rgba(0,184,107,0.3)]">
          <Check className="h-8 w-8" strokeWidth={3.5} />
        </div>

        <h2
          id="bet-success-title"
          className="mt-5 text-center text-[22px] font-extrabold tracking-tight text-slate-900"
        >
          Bet Placed Successfully!
        </h2>
        <p className="mt-1.5 px-2 text-center text-[13.5px] leading-snug text-slate-500">
          Your bet has been placed and is now available in Open Bets.
        </p>

        <div className="mt-5 divide-y divide-slate-200/80 overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC]">
          <div className="flex items-center justify-between px-4 py-3.5 text-sm">
            <span className="font-medium text-slate-500">Bet Type</span>
            <span className="font-bold text-slate-900">{betTypeLabel}</span>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5 text-sm">
            <span className="font-medium text-slate-500">Booking Code</span>
            <button
              type="button"
              onClick={handleCopyBookingCode}
              title="Tap to copy booking code"
              className="inline-flex items-center gap-1.5 font-mono-num font-extrabold tracking-wide text-slate-900 hover:text-[#006B8F] cursor-pointer"
            >
              <span>{ticket.bookingCode}</span>
              {copiedCode && <Check className="h-3.5 w-3.5 text-[#00B86B]" />}
            </button>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5 text-sm">
            <span className="font-medium text-slate-500">Stake</span>
            <span className="font-mono-num font-bold text-slate-900">
              {formatReceiptMoney(ticket.stake, ticket.currency)}
            </span>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5 text-sm">
            <span className="font-medium text-slate-500">Total Bonus</span>
            <span className="font-mono-num font-bold text-slate-900">
              +{formatReceiptMoney(bonusAmount, ticket.currency)}
            </span>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5 text-sm">
            <span className="font-medium text-slate-500">Total Return</span>
            <span className="font-mono-num font-extrabold text-[#00B86B]">
              {formatReceiptMoney(ticket.potentialPayout, ticket.currency)}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-xl bg-[#FFD60A] text-[15px] font-extrabold text-slate-900 transition-colors hover:bg-[#FACC15] active:scale-[0.99] cursor-pointer"
          >
            OK
          </button>
          <button
            type="button"
            onClick={onOpenBets}
            className="h-12 rounded-xl border-2 border-[#FFD60A] bg-white text-[15px] font-extrabold text-slate-900 transition-colors hover:bg-amber-50/70 active:scale-[0.99] cursor-pointer"
          >
            Open Bets
          </button>
        </div>
      </div>
    </div>
  );
};
