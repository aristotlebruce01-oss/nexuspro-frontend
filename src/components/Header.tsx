import React from 'react';
import { Moon, Search, Sun, User, X } from 'lucide-react';
import { CurrencyCode, NavTab } from '../types/betting';
import { formatMoney } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isAuthenticated: boolean;
  balance: number;
  currency: CurrencyCode;
  liveCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  isSearchOpen: boolean;
  onToggleSearch: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenWallet: () => void;
  onOpenAccount?: () => void;
  onOpenLogin: () => void;
  onOpenJoin: () => void;
}

const SUBNAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'live', label: 'Live' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'boosted', label: 'Boosted' },
  { id: 'games', label: 'Games' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  isAuthenticated,
  balance,
  currency,
  liveCount,
  isDark,
  onToggleTheme,
  isSearchOpen,
  onToggleSearch,
  searchQuery,
  onSearchChange,
  onOpenWallet,
  onOpenAccount,
  onOpenLogin,
  onOpenJoin,
}) => {
  return (
    <>
      <header className="sticky top-0 z-30 bg-[#0F192B] text-white border-b border-white/10">
        <div className="mx-auto flex h-[54px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab(activeTab === 'admin' ? 'home' : 'admin')}
              title="Admin Dashboard"
              aria-label="Open Admin Dashboard"
              className={`flex h-7 w-7 items-center justify-center rounded-lg font-display text-sm font-extrabold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] ${
                activeTab === 'admin'
                  ? 'bg-white text-[#061826] ring-2 ring-[#00B4D8]'
                  : 'bg-[#00B4D8] text-[#061826] hover:bg-[#22C7E8]'
              }`}
            >
              N
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="font-display text-lg font-extrabold tracking-tight cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] rounded"
            >
              <span className="text-white">Nexus</span>
              <span className="text-[#00B4D8]">Pro</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSearch}
              aria-label="Toggle fixture search"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              {isSearchOpen ? <X className="h-4.5 w-4.5" /> : <Search className="h-4.5 w-4.5" />}
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              {isDark ? <Sun className="h-4.5 w-4.5 text-[#00B4D8]" /> : <Moon className="h-4.5 w-4.5" />}
            </button>

            {isAuthenticated ? (
              <>
                {onOpenAccount && (
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    aria-label="Open account"
                    className={`hidden lg:flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      activeTab === 'account'
                        ? 'bg-white/15 text-[#00B4D8]'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <User className="h-4.5 w-4.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="px-2 py-1.5 font-mono-num text-xs sm:text-sm font-bold text-[#38BDF8] hover:text-[#7DD3FC] whitespace-nowrap cursor-pointer"
                >
                  {formatMoney(balance, currency)}
                </button>

                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="flex h-9 items-center justify-center rounded-lg bg-[#00B4D8] px-3.5 text-xs font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Deposit
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="flex h-9 items-center justify-center rounded-lg border border-white/25 bg-transparent px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={onOpenJoin}
                  className="flex h-9 items-center justify-center rounded-lg bg-[#00B4D8] px-4 text-xs font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Join
                </button>
              </>
            )}
          </div>
        </div>

        {isSearchOpen && (
          <div className="border-t border-white/10 bg-[#0B1322] px-4 py-2.5 sm:px-6">
            <div className="mx-auto flex max-w-[1440px] items-center gap-2">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search teams, leagues, or countries..."
                className="h-9 flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {activeTab !== 'deposit' && activeTab !== 'mybets' && activeTab !== 'account' && activeTab !== 'admin' && activeTab !== 'signup' && (
        <div className="bg-[#0F192B] text-white border-b border-white/10">
          <nav
            aria-label="Primary sportsbook navigation"
            className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-2 sm:px-6 no-scrollbar"
          >
            {SUBNAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex h-11 items-center gap-1.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'live' && liveCount > 0 && (
                    <span className="rounded bg-[#E11D48] px-1.5 py-0.5 font-mono-num text-[10px] font-bold leading-none text-white">
                      {liveCount}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute inset-x-1.5 bottom-0 h-[3px] rounded-t bg-[#00B4D8]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
};
