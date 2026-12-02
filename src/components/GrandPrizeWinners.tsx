import React from 'react';
import { Trophy } from 'lucide-react';
import { CurrencyCode } from '../types/betting';
import { CURRENCY_META } from '../utils/format';

interface GrandPrizeWinnersProps {
  currency: CurrencyCode;
}

interface GrandWinnerEntry {
  id: string;
  maskedUser: string;
  amountGHS: number;
  category: string;
  timeAgo: string;
}

const GRAND_WINNERS: GrandWinnerEntry[] = [
  {
    id: 'gw-1',
    maskedUser: '••••••63 won',
    amountGHS: 10000.0,
    category: 'in Sports',
    timeAgo: '20 minutes ago',
  },
  {
    id: 'gw-2',
    maskedUser: '••••••14 won',
    amountGHS: 11100.0,
    category: 'in Sports',
    timeAgo: '22 minutes ago',
  },
  {
    id: 'gw-3',
    maskedUser: '••••••37 won',
    amountGHS: 3850.5,
    category: 'in Sports',
    timeAgo: '24 minutes ago',
  },
  {
    id: 'gw-4',
    maskedUser: '••••••21 won',
    amountGHS: 5070.0,
    category: 'in Sports',
    timeAgo: '16 minutes ago',
  },
  {
    id: 'gw-5',
    maskedUser: '••••••08 won',
    amountGHS: 6420.0,
    category: 'in Sports',
    timeAgo: '18 minutes ago',
  },
  {
    id: 'gw-6',
    maskedUser: '••••••71 won',
    amountGHS: 17450.0,
    category: 'in Sports Betting',
    timeAgo: '15 minutes ago',
  },
  {
    id: 'gw-7',
    maskedUser: '••••••93 won',
    amountGHS: 13224.94,
    category: 'in Live Betting',
    timeAgo: '2 minutes ago',
  },
  {
    id: 'gw-8',
    maskedUser: '••••••41 won',
    amountGHS: 4780.5,
    category: 'in Live Betting',
    timeAgo: '7 minutes ago',
  },
];

function formatWinnerAmount(amountGHS: number, currency: CurrencyCode): string {
  const rate = CURRENCY_META[currency].rateFromGHS;
  const converted = amountGHS * rate;
  const prefix = currency === 'GHS' ? 'GHS ' : CURRENCY_META[currency].symbol;
  return `${prefix}${converted.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const GrandPrizeWinners: React.FC<GrandPrizeWinnersProps> = ({ currency }) => {
  const loopEntries = [...GRAND_WINNERS, ...GRAND_WINNERS];

  return (
    <section
      aria-label="Grand Prize Winners"
      className="mx-auto w-full max-w-[1440px] px-4 pb-6 sm:px-6"
    >
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white py-4 dark:border-white/10 dark:bg-[#121824]">
        <div className="mb-3.5 flex items-center justify-between px-4 sm:px-5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              Grand Prize Winners
            </h2>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Live Feed
          </span>
        </div>

        <div className="relative overflow-hidden">
          <div className="animate-grand-winners flex w-max items-stretch gap-3 px-4">
            {loopEntries.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="flex min-w-[238px] sm:min-w-[258px] shrink-0 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 dark:border-white/10 dark:bg-[#182132]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono-num text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {item.maskedUser}
                    </div>
                    <div className="mt-0.5 font-mono-num text-base font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
                      {formatWinnerAmount(item.amountGHS, currency)}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.timeAgo}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
