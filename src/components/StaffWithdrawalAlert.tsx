import React, { useEffect, useState } from 'react';
import { Check, User } from 'lucide-react';
import { CurrencyCode, UserRole } from '../types/betting';
import { CURRENCY_META } from '../utils/format';
import { playMomoNotificationSound } from '../utils/sound';

export interface StaffWithdrawalNotice {
  id: string;
  amount: number;
  currency: CurrencyCode;
  phoneOrRef: string;
  methodLabel: string;
  momoBalance: number;
  role: UserRole;
}

interface StaffWithdrawalAlertProps {
  notice: StaffWithdrawalNotice | null;
  onClear: () => void;
}

function formatGhcBannerMoney(amount: number, currency: CurrencyCode): string {
  const prefix = currency === 'GHS' ? 'GHC ' : CURRENCY_META[currency].symbol;
  return `${prefix}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveMomoSender(methodLabel: string, phoneOrRef: string): string {
  const digits = phoneOrRef.replace(/\D/g, '');
  const lower = methodLabel.toLowerCase();
  if (lower.includes('telecel') || /^0?(20|50)/.test(digits)) return 'T-CASH';
  if (lower.includes('mtn') || /^0?(24|54|55|59)/.test(digits)) return 'MTN MoMo';
  if (lower.includes('airtel') || /^0?(26|27|56|57)/.test(digits)) return 'AT Money';
  if (lower.includes('m-pesa') || lower.includes('mpesa')) return 'M-Pesa';
  return 'T-CASH';
}

export const StaffWithdrawalAlert: React.FC<StaffWithdrawalAlertProps> = ({
  notice,
  onClear,
}) => {
  const [showCenterModal, setShowCenterModal] = useState(false);
  const [showTopBanner, setShowTopBanner] = useState(false);
  const [bannerCompleted, setBannerCompleted] = useState(false);

  useEffect(() => {
    if (!notice) {
      setShowCenterModal(false);
      setShowTopBanner(false);
      setBannerCompleted(false);
      return;
    }

    setShowCenterModal(true);
    setShowTopBanner(false);
    setBannerCompleted(false);

    // Slide in top MoMo SMS notification + play chime ~900ms after withdrawal popup
    const showTimer = window.setTimeout(() => {
      setShowTopBanner(true);
      playMomoNotificationSound();
    }, 900);

    // Auto-dismiss top MoMo push notification cleanly
    const hideTimer = window.setTimeout(() => {
      setShowTopBanner(false);
      setBannerCompleted(true);
    }, 9000);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [notice]);

  useEffect(() => {
    if (notice && !showCenterModal && !showTopBanner && bannerCompleted) {
      onClear();
    }
  }, [notice, showCenterModal, showTopBanner, bannerCompleted, onClear]);

  useEffect(() => {
    if (!showCenterModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCenterModal(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showCenterModal]);

  if (!notice || (!showCenterModal && !showTopBanner && bannerCompleted)) return null;

  const formattedAmount = formatGhcBannerMoney(notice.amount, notice.currency);
  const formattedMomoBal = formatGhcBannerMoney(notice.momoBalance, notice.currency);
  const senderName = resolveMomoSender(notice.methodLabel, notice.phoneOrRef);

  const handleCloseModal = () => {
    setShowCenterModal(false);
  };

  const handleDismissBanner = () => {
    setShowTopBanner(false);
    setBannerCompleted(true);
  };

  return (
    <>
      {/* Top iOS-style MoMo SMS Push Notification Banner */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-3 z-[80] flex justify-center px-3 transition-all duration-500 ease-out ${
          showTopBanner ? 'translate-y-0 opacity-100' : '-translate-y-28 opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={handleDismissBanner}
          aria-label="Mobile money notification"
          className="pointer-events-auto flex w-full max-w-[420px] items-center gap-3 rounded-[22px] border border-white/15 bg-slate-900/90 px-3.5 py-3 text-left text-white shadow-[0_18px_50px_rgba(0,0,0,0.48)] backdrop-blur-xl cursor-pointer"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-400/55 text-white">
            <User className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-extrabold tracking-tight text-white">
                {senderName}
              </span>
              <span className="text-[11px] font-medium text-slate-300/80">now</span>
            </div>
            <p className="mt-0.5 text-[12px] leading-[1.35] text-slate-100">
              Payment received for {formattedAmount} from Inv Credit. Current Balance:{' '}
              {formattedMomoBal}. Available Balance: {formattedMomoBal}.
            </p>
          </div>
        </button>
      </div>

      {/* Centered "Withdrawal Successful" Popup Modal */}
      {showCenterModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={handleCloseModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-withdrawal-success-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] rounded-[26px] bg-white px-6 pb-6 pt-7 text-center text-slate-900 shadow-2xl"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#15803D] text-white shadow-md">
              <Check className="h-7 w-7" strokeWidth={3.2} />
            </div>

            <h2
              id="staff-withdrawal-success-title"
              className="mt-4 text-[18px] font-extrabold tracking-tight text-slate-900"
            >
              Withdrawal Successful
            </h2>

            <div className="mt-2 font-mono-num text-[26px] font-extrabold tracking-tight text-slate-900">
              {formattedAmount}
            </div>

            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-500">
              Sent instantly to {notice.phoneOrRef}. Admin withdrawals skip the verification gate
              and the queue.
            </p>

            <button
              type="button"
              onClick={handleCloseModal}
              className="mt-5 h-11 w-full rounded-xl bg-[#15803D] text-sm font-extrabold text-white transition-colors hover:bg-[#166534] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
