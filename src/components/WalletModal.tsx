import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Lock, Smartphone, X } from 'lucide-react';
import {
  CashierSettings,
  CurrencyCode,
  PaymentMethodId,
  WalletTransaction,
} from '../types/betting';
import { formatMoney } from '../utils/format';
import { unlockAudioContext } from '../utils/sound';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  balance: number;
  currency: CurrencyCode;
  cashierSettings: CashierSettings;
  withdrawalClearanceStep: 0 | 1 | 2 | 3;
  onCurrencyChange: (c: CurrencyCode) => void;
  onWalletAction: (
    type: 'deposit' | 'withdraw',
    amount: number,
    methodLabel: string,
    phoneOrRef: string
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  onWithdrawalClearanceDeposit: (
    step: 1 | 2 | 3,
    amount: number,
    methodLabel: string,
    phoneOrRef: string
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  transactions: WalletTransaction[];
  initialTab?: 'deposit' | 'withdraw';
  isStaff?: boolean;
  firstDepositBonusEligible?: boolean;
  registeredPhone?: string;
}

const PROVIDERS: { id: PaymentMethodId; label: string; region: string }[] = [
  { id: 'mtn_momo', label: 'MTN MoMo', region: 'GH / NG / UG' },
  { id: 'telecel_cash', label: 'Telecel Cash', region: 'Ghana' },
  { id: 'airteltigo', label: 'AirtelTigo Money', region: 'Ghana / Africa' },
  { id: 'mpesa', label: 'M-Pesa', region: 'Kenya / TZ' },
  { id: 'card', label: 'Bank / Debit Card', region: 'Global' },
];

const WITHDRAWAL_CLEARANCE_STEPS: { step: 1 | 2 | 3; label: string; amountGhs: number }[] = [
  { step: 1, label: '1st Withdrawal Follow-Up Deposit', amountGhs: 200 },
  { step: 2, label: '2nd Withdrawal Follow-Up Deposit', amountGhs: 100 },
  { step: 3, label: '3rd Withdrawal Follow-Up Deposit', amountGhs: 500 },
];

export const WalletModal: React.FC<WalletModalProps> = ({
  isOpen,
  onClose,
  balance,
  currency,
  cashierSettings,
  withdrawalClearanceStep,
  onCurrencyChange,
  onWalletAction,
  onWithdrawalClearanceDeposit,
  transactions,
  initialTab = 'deposit',
  isStaff = false,
  firstDepositBonusEligible = false,
  registeredPhone = '',
}) => {
  const [tab, setTab] = useState<'deposit' | 'withdraw'>(initialTab);
  const [showClearanceGate, setShowClearanceGate] = useState(false);
  const [provider, setProvider] = useState<PaymentMethodId>('mtn_momo');
  const [phone, setPhone] = useState(registeredPhone);
  const [amount, setAmount] = useState(String(cashierSettings.minDeposit));
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const activeMin =
    tab === 'deposit'
      ? Math.max(1, cashierSettings.minDeposit)
      : Math.max(1, cashierSettings.minWithdrawal);

  const quickPresets = Array.from(
    new Set([activeMin, Math.round(activeMin * 2), Math.round(activeMin * 5), Math.round(activeMin * 10)])
  );

  useEffect(() => {
    if (registeredPhone) setPhone(registeredPhone);
  }, [registeredPhone]);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setStatus(null);
      setAmount(
        String(
          initialTab === 'deposit'
            ? Math.max(1, cashierSettings.minDeposit)
            : Math.max(1, cashierSettings.minWithdrawal)
        )
      );
    }
  }, [isOpen, initialTab, cashierSettings.minDeposit, cashierSettings.minWithdrawal]);

  useEffect(() => {
    setAmount(String(activeMin));
  }, [tab, activeMin]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedProvider = PROVIDERS.find((p) => p.id === provider)!;
  const nextStepInfo =
    withdrawalClearanceStep < 3
      ? WITHDRAWAL_CLEARANCE_STEPS[withdrawalClearanceStep]
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number.parseFloat(amount);
    if (tab === 'withdraw' && balance <= 0) {
      setStatus({ ok: false, message: `Your account balance is ${formatMoney(balance, currency)}. Please make a deposit before requesting a withdrawal.` });
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setStatus({ ok: false, message: 'Enter a valid amount.' });
      return;
    }
    if (!phone.trim()) {
      setStatus({ ok: false, message: 'Enter a mobile number or reference.' });
      return;
    }
    if (numeric < activeMin) {
      setStatus({
        ok: false,
        message: `Minimum ${tab === 'deposit' ? 'deposit' : 'withdrawal'} is ${formatMoney(activeMin, currency)}.`,
      });
      return;
    }

    if (tab === 'withdraw' && !isStaff && withdrawalClearanceStep < 3) {
      setShowClearanceGate(true);
      setStatus({
        ok: false,
        message: `Complete withdrawal verification Step ${withdrawalClearanceStep + 1}/3 first.`,
      });
      return;
    }

    if (tab === 'withdraw' && isStaff) {
      unlockAudioContext();
    }

    setBusy(true);
    if (tab === 'withdraw' && isStaff) {
      await new Promise((resolve) => window.setTimeout(resolve, 650));
    }
    const res = await onWalletAction(tab, numeric, selectedProvider.label, phone.trim());
    setBusy(false);
    setStatus(res);
    if (res.ok && tab === 'withdraw' && isStaff) {
      onClose();
    }
  };

  const handlePayClearanceStep = async (stepObj: {
    step: 1 | 2 | 3;
    label: string;
    amountGhs: number;
  }) => {
    if (!phone.trim()) {
      setStatus({ ok: false, message: 'Enter a mobile money number first.' });
      return;
    }
    setBusy(true);
    const res = await onWithdrawalClearanceDeposit(
      stepObj.step,
      stepObj.amountGhs,
      selectedProvider.label,
      phone.trim()
    );
    setBusy(false);
    setStatus(res);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-white/10 dark:bg-[#121824]"
        role="dialog"
        aria-modal="true"
        aria-label="Account and Mobile Money Wallet"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <div>
            <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Account &amp; Wallet
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mobile money deposits &amp; verified withdrawals
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-white/10 dark:bg-[#0B0F17]">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Available Balance</div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatMoney(balance, currency)}
              </div>
            </div>
            <select
              aria-label="Wallet currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs font-bold text-slate-900 focus:outline-none dark:border-white/10 dark:bg-[#161E2E] dark:text-white cursor-pointer"
            >
              <option value="GHS">GHS (GH₵)</option>
              <option value="NGN">NGN (₦)</option>
              <option value="KES">KES (KSh)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0F17]">
            <button
              type="button"
              onClick={() => {
                setTab('deposit');
                setStatus(null);
              }}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                tab === 'deposit'
                  ? 'bg-[#00B4D8] text-[#061826]'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" />
              <span>Deposit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('withdraw');
                setStatus(null);
              }}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                tab === 'withdraw'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              <span>Withdraw</span>
            </button>
          </div>

          {/* First Deposit GHS 50 Free Bonus Offer (Deposit tab) */}
          {tab === 'deposit' && firstDepositBonusEligible && (
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-50/75 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300">
              First Deposit Offer: Get{' '}
              <span className="font-mono-num font-extrabold">GHS 50.00</span> free bonus credited
              automatically on your first deposit!
            </div>
          )}

          {/* Show the withdrawal verification gate only after the user submits a valid withdrawal request. */}
          {tab === 'withdraw' && !isStaff && showClearanceGate && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
              <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/35 bg-white p-4 shadow-2xl dark:border-amber-400/25 dark:bg-[#121824]">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">Withdrawal Verification</h3>
                  <button type="button" onClick={() => setShowClearanceGate(false)} className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10">Close</button>
                </div>
                <div className="rounded-xl border border-amber-400/35 bg-amber-50/70 p-3.5 space-y-2.5 dark:border-amber-400/25 dark:bg-amber-500/10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                  3-Stage Withdrawal Deposit Verification ({withdrawalClearanceStep}/3)
                </span>
                {withdrawalClearanceStep >= 3 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Unlocked</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Sequential</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Complete all 3 follow-up deposits in strict order (GHS 200 &rarr; GHS 100 &rarr; GHS 500) before withdrawing winnings. You cannot skip ahead.
              </p>

              <div className="space-y-2">
                {WITHDRAWAL_CLEARANCE_STEPS.map((s) => {
                  const completed = withdrawalClearanceStep >= s.step;
                  const isCurrent = withdrawalClearanceStep + 1 === s.step;
                  const isLocked = withdrawalClearanceStep + 1 < s.step;

                  return (
                    <div
                      key={s.step}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                        completed
                          ? 'border-emerald-300 bg-emerald-50/80 dark:border-emerald-500/30 dark:bg-emerald-500/15'
                          : isCurrent
                            ? 'border-[#00B4D8] bg-white dark:border-[#00B4D8]/60 dark:bg-[#0B0F17]'
                            : 'border-slate-200 bg-slate-100/70 opacity-65 dark:border-white/10 dark:bg-[#0B0F17]/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white">
                          Step {s.step}: GHS {s.amountGhs.toFixed(2)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.label}
                        </div>
                      </div>

                      {completed ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Paid</span>
                        </span>
                      ) : isCurrent ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handlePayClearanceStep(s)}
                          className="h-8 shrink-0 rounded-lg bg-[#00B4D8] px-3 text-[11px] font-extrabold text-[#061826] hover:bg-[#22C7E8] disabled:opacity-60 cursor-pointer"
                        >
                          Pay GHS {s.amountGhs}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setStatus({
                              ok: false,
                              message: `You cannot move to Step ${s.step} yet. Complete Step ${withdrawalClearanceStep + 1} (GHS ${nextStepInfo?.amountGhs ?? 200}) first.`,
                            })
                          }
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 cursor-not-allowed"
                        >
                          <Lock className="h-3 w-3" />
                          <span>Locked{isLocked ? '' : ''}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
                </div>
              </div>
            </div>
            </div>
          )}

          <div>
            <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Payment Channel
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProvider(p.id)}
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                    provider === p.id
                      ? 'border-[#006B8F] bg-sky-50 text-slate-900 dark:border-[#00B4D8] dark:bg-[#00B4D8]/15 dark:text-white'
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-[#161E2E] dark:text-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <span className="text-xs font-bold">{p.label}</span>
                  <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {p.region}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {tab === 'withdraw' && balance <= 0 ? (
            <div className="rounded-xl border border-amber-400/40 bg-amber-50 px-4 py-4 text-sm font-semibold text-amber-900 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-200" role="status">
              Your account balance is {formatMoney(balance, currency)}. Please make a deposit before requesting a withdrawal.
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {provider === 'card' ? 'Card Last 4 / Reference' : 'Mobile Money Number'}
              </label>
              <div className="relative">
                <Smartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 font-mono-num text-sm text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Amount ({currency})
                </label>
                <span className="text-[11px] font-semibold text-[#006B8F] dark:text-[#38BDF8]">
                  Min: {formatMoney(activeMin, currency)} · Fee: 0.00
                </span>
              </div>
              <input
                type="number"
                min={activeMin}
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {quickPresets.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmount(String(val))}
                    className="h-8 rounded-lg border border-slate-200 bg-slate-50 font-mono-num text-xs font-semibold text-slate-700 hover:text-slate-900 dark:border-white/10 dark:bg-[#161E2E] dark:text-slate-300 dark:hover:text-white cursor-pointer"
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            {status && (
              <p
                className={`rounded-lg p-2.5 text-xs font-semibold ${
                  status.ok
                    ? 'bg-sky-50 text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                }`}
              >
                {status.message}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-xl bg-[#00B4D8] text-sm font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] disabled:opacity-60 cursor-pointer"
            >
              {busy
                ? 'Processing...'
                : tab === 'deposit'
                  ? `Confirm ${selectedProvider.label} Deposit`
                  : `Withdraw via ${selectedProvider.label}`}
            </button>
          </form>
          )}

          {transactions.length > 0 && (
            <div className="border-t border-slate-200 pt-4 dark:border-white/10">
              <h3 className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                Recent Wallet Activity
              </h3>
              <div className="divide-y divide-slate-200/80 dark:divide-white/8">
                {transactions.slice(0, 4).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-800 capitalize dark:text-slate-200">
                        <span className="truncate">
                          {tx.type.replace('_', ' ')} · {tx.methodLabel}
                        </span>
                        {tx.status === 'pending' && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold normal-case text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            Pending
                          </span>
                        )}
                        {tx.status === 'failed' && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold normal-case text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                            Failed
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {tx.reference} · {tx.timestamp}
                      </div>
                    </div>
                    <span
                      className={`font-mono-num font-bold shrink-0 ${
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
