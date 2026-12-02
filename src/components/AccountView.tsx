import React, { useState } from 'react';
import {
  Banknote,
  ChevronRight,
  CircleDollarSign,
  Eye,
  EyeOff,
  Headphones,
  Info,
  LogOut,
  ReceiptText,
  Settings,
  ShieldCheck,
  Trophy,
  User,
  Wallet,
} from 'lucide-react';
import { AuthUser, BetTicket, CurrencyCode, WalletTransaction } from '../types/betting';
import { formatMoney } from '../utils/format';

interface AccountViewProps {
  currentUser: AuthUser | null;
  hasSuperAdmin: boolean;
  balance: number;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  tickets: BetTicket[];
  transactions: WalletTransaction[];
  onOpenAuth: (mode?: 'login' | 'signup' | 'claim') => void;
  onLogout: () => void;
  onOpenStaffConsole: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenBetHistory: () => void;
  onOpenHowToPlay: () => void;
}

type ActiveSubPanel =
  | null
  | 'tier'
  | 'settings'
  | 'loyalty'
  | 'transactions'
  | 'personal'
  | 'support';

function maskContactAccount(raw: string): string {
  const cleaned = raw.trim();
  if (cleaned.includes('@')) {
    const [local, domain] = cleaned.split('@');
    return `${local.slice(0, 2)}***@${domain}`;
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 4) return cleaned;
  return `${digits.slice(0, 2)}${'*'.repeat(Math.max(5, digits.length - 3))}${digits.slice(-1)}`;
}

export const AccountView: React.FC<AccountViewProps> = ({
  currentUser,
  hasSuperAdmin,
  balance,
  currency,
  onCurrencyChange,
  tickets,
  transactions,
  onOpenAuth,
  onLogout,
  onOpenStaffConsole,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenBetHistory,
  onOpenHowToPlay,
}) => {
  const [hideBalance, setHideBalance] = useState(false);
  const [activePanel, setActivePanel] = useState<ActiveSubPanel>(null);

  const isStaff =
    currentUser !== null &&
    (currentUser.role === 'super_admin' ||
      currentUser.role === 'admin' ||
      currentUser.role === 'sub_admin');

  const tierPoints = Math.min(100, tickets.length * 10);
  const pointsRemaining = Math.max(0, 100 - tierPoints);
  const potentialReward = Number((tierPoints * 0.25).toFixed(2));

  const togglePanel = (panel: ActiveSubPanel) => {
    setActivePanel((curr) => (curr === panel ? null : panel));
  };

  if (!currentUser) {
    return (
      <div className="mx-auto w-full max-w-2xl py-6">
        <div className="rounded-2xl border border-slate-200 bg-[#0D1B2E] p-7 text-center text-white border-white/10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#00B4D8] bg-[#132944] text-[#00B4D8]">
            <User className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-xl font-extrabold text-white">
            Sign in to NexusPro
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Access your wallet, referral rewards, bet history, or staff operations console. New
            players register using an Admin or Sub-Admin referral code.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="h-11 rounded-xl bg-[#00B4D8] px-6 text-sm font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="h-11 rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-bold text-white hover:bg-white/10 cursor-pointer"
            >
              Sign Up
            </button>
            {!hasSuperAdmin && (
              <button
                type="button"
                onClick={() => onOpenAuth('claim')}
                className="h-11 rounded-xl border border-[#00B4D8]/40 bg-[#00B4D8]/10 px-5 text-sm font-bold text-[#38BDF8] hover:bg-[#00B4D8]/20 cursor-pointer"
              >
                Setup Super Admin
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      {/* Top Dark Hero Profile & Balance Card */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0D1B2E] p-5 text-white border border-white/10">
        <div
          aria-hidden="true"
          className="pointer-events-none -right-6 -top-6 absolute flex h-40 w-40 items-center justify-center rounded-full border-[14px] border-dashed border-white/[0.04]"
        >
          <span className="font-display text-6xl font-extrabold text-white/[0.04]">N</span>
        </div>

        {/* Profile Header Row */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#00B4D8] bg-[#132944] text-[#00B4D8]">
              <User className="h-6 w-6" />
            </div>

            <div className="min-w-0">
              <button
                type="button"
                onClick={() => togglePanel('personal')}
                className="flex items-center gap-1.5 font-mono-num text-base font-extrabold text-white hover:text-[#38BDF8] cursor-pointer"
              >
                <span>{maskContactAccount(currentUser.contact)}</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
                <span>
                  <strong className="font-mono-num text-white">{tierPoints}</strong> / 100 tier
                  points
                </span>
                <button
                  type="button"
                  onClick={() => togglePanel('tier')}
                  aria-label="Tier points info"
                  className="text-slate-400 hover:text-[#38BDF8] cursor-pointer"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
                {isStaff && (
                  <span className="rounded bg-[#00B4D8]/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-[#38BDF8]">
                    {currentUser.role.replace('_', ' ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => togglePanel('settings')}
            aria-label="Account preferences"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>

        {/* Tier Progress */}
        <div className="relative mt-4 border-t border-white/12 pt-3">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="font-semibold text-white">Rookie</span>
            <span>{pointsRemaining} points to Golden Boy</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#00B4D8] transition-all"
              style={{ width: `${Math.max(4, tierPoints)}%` }}
            />
          </div>
        </div>

        {/* Total Balance */}
        <div className="relative mt-4">
          <div className="text-xs text-slate-300">Total balance</div>
          <div className="mt-1 flex items-center gap-2.5">
            <span className="font-mono-num text-3xl font-extrabold tracking-tight text-[#00B4D8]">
              {hideBalance ? '••••••' : formatMoney(balance, currency)}
            </span>
            <button
              type="button"
              onClick={() => setHideBalance((v) => !v)}
              aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              {hideBalance ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Deposit & Withdraw Buttons */}
        <div className="relative mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenDeposit}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#00B4D8] px-4 text-sm font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] cursor-pointer"
          >
            <Wallet className="h-4 w-4" />
            <span>Deposit</span>
          </button>

          <button
            type="button"
            onClick={onOpenWithdraw}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 text-sm font-bold text-white transition-colors hover:bg-white/10 cursor-pointer"
          >
            <Banknote className="h-4 w-4" />
            <span>Withdraw</span>
          </button>
        </div>
      </section>

      {/* Expandable Tier Info / Settings Panel */}
      {activePanel === 'tier' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:bg-[#121824] dark:text-slate-300">
          <div className="font-bold text-slate-900 dark:text-white">How Tier Points Work</div>
          <p className="mt-1">
            Earn 10 tier points per placed ticket on NexusPro. Reach 100 points to unlock Golden
            Boy status with boosted cashback offers and priority withdrawals.
          </p>
        </section>
      )}

      {activePanel === 'settings' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Display Currency
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Switch wallet &amp; stake currency
              </div>
            </div>
            <select
              aria-label="Account currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-bold text-slate-900 focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white cursor-pointer"
            >
              <option value="GHS">GHS (GH₵)</option>
              <option value="NGN">NGN (₦)</option>
              <option value="KES">KES (KSh)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
        </section>
      )}

      {/* Loyalty Rewards Card */}
      <button
        type="button"
        onClick={() => togglePanel('loyalty')}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-[#121824] dark:hover:bg-white/[0.03] cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <Trophy className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />
          <span className="text-sm font-bold text-slate-900 dark:text-white">Loyalty rewards</span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-right">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Potential reward</div>
            <div className="font-mono-num text-sm font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
              {formatMoney(potentialReward, currency)}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </div>
      </button>

      {activePanel === 'loyalty' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-white/10 dark:bg-[#121824] dark:text-slate-300">
          <div className="font-bold text-slate-900 dark:text-white">Weekly Loyalty Bonus</div>
          <p className="mt-1">
            You currently have <strong className="text-slate-900 dark:text-white">{tierPoints}</strong>{' '}
            tier points. Place multi-leg tickets to grow your potential weekly reward balance.
          </p>
        </section>
      )}

      {/* 2-Column Quick Tile Grid: Bet history | Transactions */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenBetHistory}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-4.5 text-center transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-[#121824] dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <ReceiptText className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />
          <span className="text-sm font-bold text-slate-900 dark:text-white">Bet history</span>
        </button>

        <button
          type="button"
          onClick={() => togglePanel('transactions')}
          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border px-4 py-4.5 text-center transition-colors cursor-pointer ${
            activePanel === 'transactions'
              ? 'border-[#006B8F] bg-sky-50/70 dark:border-[#00B4D8] dark:bg-[#00B4D8]/10'
              : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-white/10 dark:bg-[#121824] dark:hover:bg-white/[0.03]'
          }`}
        >
          <CircleDollarSign className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />
          <span className="text-sm font-bold text-slate-900 dark:text-white">Transactions</span>
        </button>
      </div>

      {/* Expandable Transactions Panel */}
      {activePanel === 'transactions' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-extrabold text-slate-900 dark:text-white">
              Recent Transactions
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {transactions.length} entries
            </span>
          </div>
          {transactions.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">No transactions yet.</p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-white/8">
              {transactions.slice(0, 8).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <div className="font-semibold capitalize text-slate-800 dark:text-slate-200">
                      {tx.type.replace('_', ' ')} · {tx.methodLabel}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {tx.reference} · {tx.timestamp}
                    </div>
                  </div>
                  <span
                    className={`font-mono-num font-bold ${
                      tx.type === 'deposit' || tx.type === 'bet_payout' || tx.type === 'cashout'
                        ? 'text-[#006B8F] dark:text-[#38BDF8]'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tx.type === 'withdraw' || tx.type === 'bet_stake' ? '-' : '+'}
                    {formatMoney(tx.amount, tx.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Grouped List Menu Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white divide-y divide-slate-200/80 dark:border-white/10 dark:bg-[#121824] dark:divide-white/10">
        {isStaff && (
          <button
            type="button"
            onClick={onOpenStaffConsole}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <ShieldCheck className="h-4.5 w-4.5 text-[#006B8F] dark:text-[#00B4D8]" />
              <span className="text-sm font-bold text-[#006B8F] dark:text-[#38BDF8]">
                Staff &amp; Referral Console
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>
        )}

        <button
          type="button"
          onClick={() => togglePanel('personal')}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <User className="h-4.5 w-4.5 text-slate-500 dark:text-slate-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Personal details
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </button>

        {activePanel === 'personal' && (
          <div className="bg-slate-50/70 p-4 text-xs space-y-1.5 dark:bg-[#0B0F17]/60">
            <div className="flex justify-between">
              <span className="text-slate-500">Name</span>
              <span className="font-bold text-slate-900 dark:text-white">{currentUser.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Mobile Number</span>
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                {currentUser.phone ?? currentUser.contact}
              </span>
            </div>
            {currentUser.email && (
              <div className="flex justify-between">
                <span className="text-slate-500">Email</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {currentUser.email}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Account Role</span>
              <span className="font-bold uppercase text-[#006B8F] dark:text-[#38BDF8]">
                {currentUser.role.replace('_', ' ')}
              </span>
            </div>
            {currentUser.referredByCode && (
              <div className="flex justify-between">
                <span className="text-slate-500">Referred By</span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {currentUser.referredByCode}
                </span>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onOpenHowToPlay}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <Info className="h-4.5 w-4.5 text-slate-500 dark:text-slate-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              How to play
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => togglePanel('support')}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <Headphones className="h-4.5 w-4.5 text-slate-500 dark:text-slate-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Customer service
            </span>
          </span>
          <span className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-[#00B4D8]" aria-hidden="true" />
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </span>
        </button>

        {activePanel === 'support' && (
          <div className="bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-600 dark:bg-[#0B0F17]/60 dark:text-slate-300">
            <div className="font-bold text-slate-900 dark:text-white">
              24/7 NexusPro Player Support
            </div>
            <p className="mt-1">
              Need help with deposits, bet settlement, or booking codes? Reach our support desk
              anytime at{' '}
              <span className="font-semibold text-[#006B8F] dark:text-[#38BDF8]">
                support@nexuspro.app
              </span>
              .
            </p>
          </div>
        )}
      </section>

      {/* Log out Button Card */}
      <button
        type="button"
        onClick={onLogout}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-3.5 text-sm font-bold text-[#DC2626] transition-colors hover:bg-rose-50/60 dark:border-white/10 dark:bg-[#121824] dark:text-rose-400 dark:hover:bg-rose-500/10 cursor-pointer"
      >
        <LogOut className="h-4 w-4" />
        <span>Log out</span>
      </button>
    </div>
  );
};
