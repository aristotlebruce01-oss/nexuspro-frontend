import { CurrencyCode } from '../types/betting';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; rateFromGHS: number; quickStakes: number[]; defaultBalance: number }
> = {
  GHS: { symbol: 'GH₵', rateFromGHS: 1, quickStakes: [10, 25, 50, 200], defaultBalance: 2500 },
  NGN: { symbol: '₦', rateFromGHS: 110, quickStakes: [1000, 2500, 5000, 20000], defaultBalance: 275000 },
  KES: { symbol: 'KSh', rateFromGHS: 9, quickStakes: [100, 250, 500, 2000], defaultBalance: 22500 },
  USD: { symbol: '$', rateFromGHS: 0.068, quickStakes: [5, 10, 25, 100], defaultBalance: 250 },
};

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const { symbol } = CURRENCY_META[currency];
  return `${symbol}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatOdds(odds: number): string {
  return odds.toFixed(2);
}

export function getAccaBonusPercent(legCount: number): number {
  if (legCount < 3) return 0;
  if (legCount === 3) return 3;
  if (legCount === 4) return 5;
  if (legCount === 5) return 8;
  if (legCount <= 7) return 12;
  if (legCount <= 10) return 20;
  return 30;
}

export function generateBookingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `NP-${suffix}`;
}

export function generateTicketId(): string {
  const num = Math.floor(1000000 + Math.random() * 9000000);
  return `TKT-${num}`;
}
