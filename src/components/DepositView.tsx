import React, { useRef, useState } from 'react';
import { ArrowLeft, Check, HelpCircle, Smartphone } from 'lucide-react';
import { CashierSettings, CurrencyCode, PaymentMethodId, WalletTransaction } from '../types/betting';
import { formatMoney } from '../utils/format';

interface DepositViewProps {
  balance: number;
  currency: CurrencyCode;
  cashierSettings: CashierSettings;
  onCurrencyChange: (c: CurrencyCode) => void;
  onBack: () => void;
  onWalletAction: (
    type: 'deposit' | 'withdraw',
    amount: number,
    methodLabel: string,
    phoneOrRef: string
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  transactions: WalletTransaction[];
  onOpenAccountModal: () => void;
  firstDepositBonusEligible?: boolean;
}

const NETWORKS: {
  id: PaymentMethodId;
  badge: string;
  badgeBg: string;
  badgeText: string;
  label: string;
}[] = [
  {
    id: 'mtn_momo',
    badge: 'MTN',
    badgeBg: '#F59E0B',
    badgeText: '#0F172A',
    label: 'MTN Mobile Money',
  },
  {
    id: 'telecel_cash',
    badge: 'TLC',
    badgeBg: '#DC2626',
    badgeText: '#FFFFFF',
    label: 'Telecel Cash',
  },
  {
    id: 'airteltigo',
    badge: 'AT',
    badgeBg: '#1D4ED8',
    badgeText: '#FFFFFF',
    label: 'AirtelTigo Money',
  },
  {
    id: 'mpesa',
    badge: 'M-P',
    badgeBg: '#0284C7',
    badgeText: '#FFFFFF',
    label: 'M-Pesa',
  },
  {
    id: 'card',
    badge: 'CARD',
    badgeBg: '#0F172A',
    badgeText: '#FFFFFF',
    label: 'Debit / Bank Card',
  },
];

const DEPOSIT_MAX: Record<CurrencyCode, number> = {
  GHS: 50000,
  NGN: 5000000,
  KES: 300000,
  USD: 5000,
};

function maskPhone(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '');
  if (cleaned.length <= 5) return cleaned;
  const start = cleaned.slice(0, 2);
  const end = cleaned.slice(-3);
  return `${start}****${end}`;
}

export const DepositView: React.FC<DepositViewProps> = ({
  balance,
  currency,
  cashierSettings,
  onCurrencyChange,
  onBack,
  onWalletAction,
  transactions,
  onOpenAccountModal,
  firstDepositBonusEligible = false,
}) => {
  const [phone, setPhone] = useState('551234878');
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('551234878');

  const [networkId, setNetworkId] = useState<PaymentMethodId>('mtn_momo');
  const [isChangingNetwork, setIsChangingNetwork] = useState(false);

  const [amountInput, setAmountInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const minDeposit = Math.max(1, cashierSettings.minDeposit);
  const maxDeposit = Math.max(minDeposit * 10, DEPOSIT_MAX[currency]);
  const presets = Array.from(
    new Set([
      minDeposit,
      Math.round(minDeposit * 2),
      Math.round(minDeposit * 5),
      Math.round(minDeposit * 10),
    ])
  );
  const limits = { min: minDeposit, firstMin: minDeposit, max: maxDeposit, presets };

  const selectedNetwork = NETWORKS.find((n) => n.id === networkId) ?? NETWORKS[0];
  const numericAmount = Number.parseFloat(amountInput);
  const isValidAmount =
    Number.isFinite(numericAmount) && numericAmount >= limits.min && numericAmount <= limits.max;

  const handleSavePhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneDraft.trim().length >= 6) {
      setPhone(phoneDraft.trim());
    }
    setIsEditingPhone(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    setFeedback(null);
    if (!Number.isFinite(numericAmount) || numericAmount < limits.min) {
      setFeedback({
        ok: false,
        message: `Minimum deposit is ${formatMoney(limits.min, currency)}.`,
      });
      return;
    }
    if (numericAmount > limits.max) {
      setFeedback({
        ok: false,
        message: `Maximum per transaction is ${formatMoney(limits.max, currency)}.`,
      });
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setFeedback({ ok: true, message: 'Starting your secure payment… Please keep this page open.' });
    try {
      const res = await onWalletAction('deposit', numericAmount, selectedNetwork.label, `+233 ${phone}`);
      setFeedback(res);
      if (res.ok && !/being checked|do not retry|awaiting|pending|processing/i.test(res.message)) {
        setAmountInput('');
      }
    } catch (error) {
      setFeedback({
        ok: false,
        message: error instanceof Error ? error.message : 'We could not start your deposit. Please check your connection.',
      });
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const recentDeposits = transactions.filter((t) => t.type === 'deposit').slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      {/* Top Page Title Bar: Back Arrow + Deposit | Balance */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to sportsbook"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-200/70 dark:text-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
            Deposit
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="text-xs font-semibold text-[#006B8F] hover:underline dark:text-[#38BDF8] cursor-pointer"
          >
            Withdraw
          </button>
          <div className="flex items-center gap-1.5 text-sm">
            <span className="text-slate-500 dark:text-slate-400">Balance</span>
            <span className="font-mono-num font-extrabold text-slate-900 dark:text-white">
              {formatMoney(balance, currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Responsive Deposit Grid */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        {/* Left: Deposit Form Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#121824]">
          {firstDepositBonusEligible && (
            <div className="mb-4 rounded-xl border border-emerald-400/35 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300">
              Welcome Offer: Get <span className="font-mono-num font-extrabold">GHS 50.00</span>{' '}
              free bonus automatically on your first deposit!
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Pay from */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                Pay from
              </label>

              {isEditingPhone ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#006B8F] bg-white px-3 py-2 dark:border-[#00B4D8] dark:bg-[#0B0F17]">
                  <Smartphone className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="font-mono-num text-sm font-semibold text-slate-500">+233</span>
                  <input
                    type="tel"
                    autoFocus
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder="551234878"
                    className="h-8 flex-1 bg-transparent font-mono-num text-sm font-bold text-slate-900 focus:outline-none dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSavePhone}
                    className="rounded-lg bg-[#00B4D8] px-3 py-1.5 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex h-12 items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 dark:border-white/10 dark:bg-[#0B0F17]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Smartphone className="h-4 w-4 text-slate-400 shrink-0" />
                    <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white truncate">
                      <span className="font-medium text-slate-500 dark:text-slate-400">+233 </span>
                      {maskPhone(phone)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneDraft(phone);
                      setIsEditingPhone(true);
                    }}
                    className="text-xs font-bold text-[#006B8F] hover:underline dark:text-[#38BDF8] shrink-0 cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              )}
            </div>

            {/* Network */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                Network
              </label>

              <div className="flex h-12 items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 dark:border-white/10 dark:bg-[#0B0F17]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="inline-flex h-6 min-w-[40px] items-center justify-center rounded px-2 font-display text-[11px] font-extrabold tracking-tight shrink-0"
                    style={{
                      backgroundColor: selectedNetwork.badgeBg,
                      color: selectedNetwork.badgeText,
                    }}
                  >
                    {selectedNetwork.badge}
                  </span>
                  <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {selectedNetwork.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsChangingNetwork((v) => !v)}
                  className="text-xs font-bold text-[#006B8F] hover:underline dark:text-[#38BDF8] shrink-0 cursor-pointer"
                >
                  {isChangingNetwork ? 'Done' : 'Change'}
                </button>
              </div>

              {isChangingNetwork && (
                <div className="mt-2 grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-white/10 dark:bg-[#161E2E]">
                  {NETWORKS.map((net) => {
                    const active = net.id === networkId;
                    return (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() => {
                          setNetworkId(net.id);
                          setIsChangingNetwork(false);
                        }}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-sky-50 text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]'
                            : 'text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="inline-flex h-5 min-w-[36px] items-center justify-center rounded px-1.5 font-display text-[10px] font-extrabold"
                            style={{ backgroundColor: net.badgeBg, color: net.badgeText }}
                          >
                            {net.badge}
                          </span>
                          <span>{net.label}</span>
                        </span>
                        {active && <Check className="h-4 w-4" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="deposit-amount-input"
                  className="text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  Amount ({currency})
                </label>
                <select
                  aria-label="Deposit currency"
                  value={currency}
                  onChange={(e) => {
                    onCurrencyChange(e.target.value as CurrencyCode);
                    setAmountInput('');
                    setFeedback(null);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono-num text-[11px] font-bold text-slate-700 focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-200 cursor-pointer"
                >
                  <option value="GHS">GHS</option>
                  <option value="NGN">NGN</option>
                  <option value="KES">KES</option>
                  <option value="USD">USD</option>
                </select>
              </div>

              <input
                id="deposit-amount-input"
                type="number"
                min={limits.min}
                max={limits.max}
                step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={`Min. ${limits.min.toFixed(2)}`}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 font-mono-num text-sm font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white dark:focus:border-[#00B4D8]"
              />

              <div className="grid grid-cols-4 gap-2">
                {limits.presets.map((preset) => {
                  const selected = Number.parseFloat(amountInput) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAmountInput(String(preset));
                        setFeedback(null);
                      }}
                      className={`h-10 rounded-xl border font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#00B4D8] bg-[#00B4D8] text-[#061826]'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-200 dark:hover:bg-white/5'
                      }`}
                    >
                      {preset.toLocaleString('en-US')}
                    </button>
                  );
                })}
              </div>
            </div>

            {feedback && (
              <div
                className={`rounded-xl p-3 text-xs font-semibold ${
                  feedback.ok
                    ? 'bg-sky-50 text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                }`}
              >
                {feedback.message}
              </div>
            )}

            <button
              type="submit"
              disabled={!isValidAmount || isSubmitting}
              aria-busy={isSubmitting}
              className={`h-12 w-full rounded-xl text-sm font-extrabold transition-colors ${
                isValidAmount && !isSubmitting
                  ? 'bg-[#00B4D8] text-[#061826] hover:bg-[#22C7E8] cursor-pointer'
                  : 'bg-[#E9EFF4] text-slate-500 cursor-not-allowed dark:bg-white/10 dark:text-slate-400'
              }`}
            >
              {isSubmitting ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                  Connecting securely…
                </span>
              ) : 'Deposit'}
            </button>
          </form>
        </section>

        {/* Right: Good to know Card + Recent Deposits */}
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#121824]">
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              Good to know
            </h2>

            <div className="mt-3.5 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <p>
                Most per transaction:{' '}
                <strong className="font-mono-num text-slate-900 dark:text-white">
                  {formatMoney(limits.max, currency)}
                </strong>
                . To deposit more, make several payments.
              </p>

              <p>
                Least per deposit:{' '}
                <strong className="font-mono-num text-slate-900 dark:text-white">
                  {formatMoney(limits.min, currency)}
                </strong>
                . Your first deposit must be at least{' '}
                <strong className="font-mono-num text-slate-900 dark:text-white">
                  {formatMoney(limits.firstMin, currency)}
                </strong>
                .
              </p>

              <p>There are no fees on deposits.</p>

              <p>You can only withdraw to the mobile number you registered with.</p>
            </div>

            <div className="mt-4 pt-1">
              <button
                type="button"
                onClick={() => setShowHowItWorks((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006B8F] hover:underline dark:text-[#38BDF8] cursor-pointer"
              >
                <HelpCircle className="h-4 w-4" />
                <span>How deposits work</span>
              </button>

              {showHowItWorks && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-300">
                  Choose your mobile money network, enter an amount above the minimum, and tap
                  Deposit. Your deposit remains pending until a verified payment provider
                  confirmation credits your wallet automatically.
                </div>
              )}
            </div>
          </section>

          {recentDeposits.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
              <h3 className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                Recent Deposits
              </h3>
              <div className="divide-y divide-slate-200/80 dark:divide-white/8">
                {recentDeposits.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                        <span className="truncate">{tx.methodLabel}</span>
                        {tx.status === 'pending' ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            Pending
                          </span>
                        ) : tx.status === 'failed' ? (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                            Failed
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            Confirmed
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {tx.reference} · {tx.timestamp}
                      </div>
                    </div>
                    <span className="font-mono-num font-bold text-[#006B8F] dark:text-[#38BDF8] shrink-0">
                      +{formatMoney(tx.amount, tx.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
