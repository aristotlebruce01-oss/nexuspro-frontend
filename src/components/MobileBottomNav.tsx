import React from 'react';
import { ReceiptText, Ticket, Tv, User } from 'lucide-react';
import { NavTab } from '../types/betting';

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  selectionCount: number;
  openBetCount: number;
  onOpenSlip: () => void;
  onOpenAccount: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  selectionCount,
  openBetCount,
  onOpenSlip,
  onOpenAccount,
}) => {
  const isHomeActive =
    activeTab === 'home' ||
    activeTab === 'today' ||
    activeTab === 'tomorrow' ||
    activeTab === 'boosted' ||
    activeTab === 'games';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid h-[62px] grid-cols-5 items-center border-t border-white/10 bg-[#0F192B] px-1 text-white lg:hidden"
    >
      <button
        type="button"
        onClick={() => onSelectTab('home')}
        className="relative flex h-full flex-col items-center justify-center gap-1 cursor-pointer"
      >
        {isHomeActive && (
          <span className="absolute top-0 h-[2.5px] w-8 rounded-b bg-[#00B4D8]" />
        )}
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-md font-display text-xs font-extrabold ${
            isHomeActive ? 'bg-[#00B4D8] text-[#061826]' : 'bg-white/15 text-slate-200'
          }`}
        >
          N
        </span>
        <span
          className={`text-[10px] font-semibold ${
            isHomeActive ? 'text-[#00B4D8]' : 'text-slate-300'
          }`}
        >
          Home
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('live')}
        className="relative flex h-full flex-col items-center justify-center gap-1 cursor-pointer"
      >
        {activeTab === 'live' && (
          <span className="absolute top-0 h-[2.5px] w-8 rounded-b bg-[#00B4D8]" />
        )}
        <Tv
          className={`h-5 w-5 ${
            activeTab === 'live' ? 'text-[#00B4D8]' : 'text-slate-300'
          }`}
        />
        <span
          className={`text-[10px] font-semibold ${
            activeTab === 'live' ? 'text-[#00B4D8]' : 'text-slate-300'
          }`}
        >
          Live
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenSlip}
        className="relative flex h-full flex-col items-center justify-center gap-1 cursor-pointer"
      >
        <span className="relative flex h-8 w-10 items-center justify-center rounded-lg bg-[#00B4D8] text-[#061826] shadow-md">
          <ReceiptText className="h-4.5 w-4.5" />
          {selectionCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E11D48] px-1 font-mono-num text-[10px] font-bold text-white">
              {selectionCount}
            </span>
          )}
        </span>
        <span className="text-[10px] font-bold text-white">Slip</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('mybets')}
        className="relative flex h-full flex-col items-center justify-center gap-1 cursor-pointer"
      >
        {activeTab === 'mybets' && (
          <span className="absolute top-0 h-[2.5px] w-8 rounded-b bg-[#00B4D8]" />
        )}
        <div className="relative">
          <Ticket
            className={`h-5 w-5 ${
              activeTab === 'mybets' ? 'text-[#00B4D8]' : 'text-slate-300'
            }`}
          />
          {openBetCount > 0 && (
            <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#00B4D8] px-1 font-mono-num text-[10px] font-bold text-[#061826]">
              {openBetCount}
            </span>
          )}
        </div>
        <span
          className={`text-[10px] font-semibold ${
            activeTab === 'mybets' ? 'text-[#00B4D8]' : 'text-slate-300'
          }`}
        >
          My Bets
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenAccount}
        className="relative flex h-full flex-col items-center justify-center gap-1 cursor-pointer"
      >
        {activeTab === 'account' && (
          <span className="absolute top-0 h-[2.5px] w-8 rounded-b bg-[#00B4D8]" />
        )}
        <User
          className={`h-5 w-5 ${
            activeTab === 'account' ? 'text-[#00B4D8]' : 'text-slate-300'
          }`}
        />
        <span
          className={`text-[10px] font-semibold ${
            activeTab === 'account' ? 'text-[#00B4D8]' : 'text-slate-300'
          }`}
        >
          Account
        </span>
      </button>
    </nav>
  );
};
