import React from 'react';
import { HelpCircle, ShieldCheck, Ticket, Wallet } from 'lucide-react';
import { RecentWinItem } from '../types/betting';

interface QuickActionsBarProps {
  recentWins: RecentWinItem[];
  onOpenLoadCode: () => void;
  onOpenCheckBet: () => void;
  onOpenDeposit: () => void;
  onOpenHowToPlay: () => void;
}

export const QuickActionsBar: React.FC<QuickActionsBarProps> = ({
  recentWins,
  onOpenLoadCode,
  onOpenCheckBet,
  onOpenDeposit,
  onOpenHowToPlay,
}) => {
  const actions = [
    {
      id: 'load-code',
      label: 'Load code',
      icon: <Ticket className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />,
      onClick: onOpenLoadCode,
    },
    {
      id: 'check-bet',
      label: 'Check bet',
      icon: <ShieldCheck className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />,
      onClick: onOpenCheckBet,
    },
    {
      id: 'deposit',
      label: 'Deposit',
      icon: <Wallet className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />,
      onClick: onOpenDeposit,
    },
    {
      id: 'how-to-play',
      label: 'How to play',
      icon: <HelpCircle className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />,
      onClick: onOpenHowToPlay,
    },
  ];

  return (
    <div className="space-y-3">
      {/* 4 Quick Action Cards */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {actions.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className="flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-[#121824] dark:hover:border-white/20 dark:hover:bg-[#161E2E] cursor-pointer"
          >
            {item.icon}
            <span className="text-[11px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
              {item.label}
            </span>
          </button>
        ))}
      </div>

      {/* Recent Wins Ticker */}
      {recentWins.length > 0 && (
        <div className="flex items-center gap-3 overflow-x-auto rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-[#121824] no-scrollbar">
          <span className="text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            RECENT WINS
          </span>
          <div className="flex items-center gap-4 text-xs whitespace-nowrap">
            {recentWins.map((win) => (
              <div key={win.id} className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono-num font-bold text-[#006B8F] dark:text-[#38BDF8]">
                  {win.payoutLabel}
                </span>
                <span className="font-mono-num text-slate-500 dark:text-slate-400">
                  {win.maskedPhone}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
