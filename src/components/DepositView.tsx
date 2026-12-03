import React, { useEffect, useRef, useState } from 'react';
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
  ) => Promise<{ ok: boolean; message: string; depositId?: string; status?: string; nextAction?: Record<string, unknown>; retryAfterSeconds?: number }> |
    { ok: boolean; message: string; depositId?: string; status?: string; nextAction?: Record<string, unknown>; retryAfterSeconds?: number };
  onVerifyDeposit: (depositId: string) => Promise<{ status: string; message?: string }>;
  returnDepositId?: string;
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
    id: 'card',
    badge: 'CARD',
    badgeBg: '#0F172A',
    badgeText: '#FFFFFF',
    label: 'Debit / Bank Card',
  },
];

const DEPOSIT_MAX: Record<CurrencyCode, number> = {
  GHS: 5000,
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
  onVerifyDeposit,
  returnDepositId,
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
  const submitLock = useRef(false);
  const [pendingPrompt, setPendingPrompt] = useState<{ depositId: string; fallback?: string } | null>(null);
  const [pendingManualCheck, setPendingManualCheck] = useState(false);
  const verifyRef = useRef(onVerifyDeposit);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [returnPaymentStatus, setReturnPaymentStatus] = useState<{ status: string; message?: string } | null>(null);
  const [manualReturnCheck, setManualReturnCheck] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);

  useEffect(() => {
    verifyRef.current = onVerifyDeposit;
  }, [onVerifyDeposit]);

  useEffect(() => {
    if (!returnDepositId) return;
    let attempts = 0;
    let stopped = false;
    setReturnPaymentStatus({ status: 'pending', message: 'We are confirming your payment. Do not pay again.' });

    const checkStatus = async () => {
      if (stopped) return;
      attempts += 1;
      try {
        const result = await verifyRef.current(returnDepositId);
        const status = String(result.status || 'pending').toLowerCase();
        setReturnPaymentStatus({ status, message: result.message });
        if (status === 'completed' || status === 'succeeded' || status === 'failed') {
          stopped = true;
          window.clearInterval(timer);
          return;
        }
      } catch {
        setReturnPaymentStatus({ status: 'pending', message: 'We are confirming your payment. Do not pay again.' });
      }
      if (attempts >= 225) {
        stopped = true;
        window.clearInterval(timer);
        setReturnPaymentStatus({
          status: 'pending',
          message: 'Still awaiting confirmation. Please use Check again; do not pay again.',
        });
      }
    };

    const timer = window.setInterval(() => void checkStatus(), 4000);
    void checkStatus();
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [returnDepositId]);

  useEffect(() => {
    if (!pendingPrompt) return;
    let attempts = 0;
    let stopped = false;
    const timer = window.setInterval(async () => {
      if (stopped) return;
      attempts += 1;
      try {
        const result = await verifyRef.current(pendingPrompt.depositId);
        const status = result.status.toLowerCase();
        if (status === 'completed' || status === 'succeeded') {
          stopped = true;
          window.clearInterval(timer);
          setPendingPrompt(null);
          setFeedback({ ok: true, message: result.message || 'Payment successful. Your wallet has been updated.' });
        } else if (status === 'failed' || status === 'cancelled' || status === 'canceled') {
          stopped = true;
          window.clearInterval(timer);
          setPendingPrompt(null);
          setFeedback({ ok: false, message: result.message || 'The payment was not completed. You can start a new deposit.' });
        } else if (attempts >= 225) {
          stopped = true;
          window.clearInterval(timer);
          setFeedback({ ok: true, message: 'Still waiting for ShinobiPay confirmation. Do not make another payment yet; check your wallet activity shortly.' });
        }
      } catch {
        if (attempts >= 225) {
          stopped = true;
          window.clearInterval(timer);
          setFeedback({ ok: true, message: 'We are still waiting for payment confirmation. Please do not retry until the transaction status is checked.' });
        }
      }
    }, 4000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [pendingPrompt?.depositId]);

  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownRemaining((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownRemaining]);

  const minDeposit = Math.max(1, cashierSettings.minDeposit);
  const maxDeposit = currency === 'GHS'
    ? Math.min(5000, Math.max(minDeposit * 10, DEPOSIT_MAX.GHS))
    : Math.max(minDeposit * 10, DEPOSIT_MAX[currency]);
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
    if (submitLock.current || pendingPrompt) return;
    setFeedback(null);
    if (cooldownRemaining > 0) {
      setFeedback({ ok: false, message: `Please wait ${cooldownRemaining} seconds before trying again.` });
      return;
    }
    if (currency !== 'GHS') {
      setFeedback({ ok: false, message: 'ShinobiPay deposits are currently available in GHS only.' });
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount < limits.min) {
      setFeedback({ ok: false, message: `Minimum deposit is ${formatMoney(limits.min, currency)}.` });
      return;
    }
    if (numericAmount > limits.max) {
      setFeedback({ ok: false, message: `Maximum per transaction is ${formatMoney(limits.max, currency)}.` });
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setFeedback({ ok: true, message: 'Connecting securely to ShinobiPay…' });
    try {
      const res = await onWalletAction('deposit', numericAmount, selectedNetwork.label, `+233 ${phone}`);
      setFeedback(res);
      if (!res.ok && typeof res.retryAfterSeconds === 'number' && res.retryAfterSeconds > 0) {
        setCooldownRemaining(Math.ceil(res.retryAfterSeconds));
      }
      if (res.ok) {
        setAmountInput('');
        const responseStatus = String(res.status ?? 'pending').toLowerCase();
        if (res.depositId && responseStatus !== 'completed' && responseStatus !== 'failed') {
          setPendingPrompt({ depositId: res.depositId });
          setFeedback({
            ok: true,
            message: 'We are confirming your payment. Do not pay again.',
          });
        }
      }
    } finally {
      submitLock.current = false;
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

      {returnDepositId && returnPaymentStatus && (
        <section className={`rounded-2xl border p-4 ${
          returnPaymentStatus.status === 'completed' || returnPaymentStatus.status === 'succeeded'
            ? 'border-emerald-400/40 bg-emerald-50 dark:bg-emerald-500/10'
            : returnPaymentStatus.status === 'failed'
              ? 'border-rose-400/40 bg-rose-50 dark:bg-rose-500/10'
              : 'border-amber-400/40 bg-amber-50 dark:bg-amber-500/10'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                {returnPaymentStatus.status === 'completed' || returnPaymentStatus.status === 'succeeded'
                  ? 'Payment successful.'
                  : returnPaymentStatus.status === 'failed'
                    ? 'Payment failed.'
                    : 'Still awaiting confirmation'}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {returnPaymentStatus.message ||
                  (returnPaymentStatus.status === 'completed' || returnPaymentStatus.status === 'succeeded'
                    ? 'Your wallet has been updated.'
                    : returnPaymentStatus.status === 'failed'
                      ? 'You were not charged.'
                      : 'We are confirming your payment. Do not pay again.')}
              </p>
            </div>
            {returnPaymentStatus.status !== 'completed' &&
              returnPaymentStatus.status !== 'succeeded' &&
              returnPaymentStatus.status !== 'failed' && (
                <button
                  type="button"
                  disabled={manualReturnCheck}
                  onClick={async () => {
                    setManualReturnCheck(true);
                    try {
                      const result = await onVerifyDeposit(returnDepositId);
                      setReturnPaymentStatus({ status: result.status, message: result.message });
                    } catch {
                      setReturnPaymentStatus({
                        status: 'pending',
                        message: 'We are confirming your payment. Do not pay again.',
                      });
                    } finally {
                      setManualReturnCheck(false);
                    }
                  }}
                  className="rounded-lg bg-[#006B8F] px-3.5 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  {manualReturnCheck ? 'Checking…' : 'Check again'}
                </button>
              )}
          </div>
        </section>
      )}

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

            {pendingPrompt && (
              <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                <div className="flex items-center gap-2 font-extrabold">
                  <Smartphone className="h-5 w-5" />
                  Payment confirmation pending
                </div>
                <p>We are confirming your payment with ShinobiPay. Do not pay again. Keep this screen open while we check the transaction.</p>
                <button
                  type="button"
                  disabled={pendingManualCheck}
                  onClick={async () => {
                    setPendingManualCheck(true);
                    try {
                      const result = await onVerifyDeposit(pendingPrompt.depositId);
                      const status = String(result.status || 'pending').toLowerCase();
                      if (status === 'completed' || status === 'succeeded') {
                        setPendingPrompt(null);
                        setFeedback({ ok: true, message: 'Payment successful. Your wallet has been updated.' });
                      } else if (status === 'failed') {
                        setPendingPrompt(null);
                        setFeedback({ ok: false, message: result.message || 'Payment failed. You were not charged.' });
                      } else {
                        setFeedback({ ok: true, message: result.message || 'We are confirming your payment. Do not pay again.' });
                      }
                    } catch {
                      setFeedback({ ok: true, message: 'We are confirming your payment. Do not pay again.' });
                    } finally {
                      setPendingManualCheck(false);
                    }
                  }}
                  className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-extrabold disabled:opacity-60"
                >
                  {pendingManualCheck ? 'Checking…' : 'Check again'}
                </button>
                <p className="text-xs opacity-80">Your wallet is credited only after ShinobiPay confirms successful payment.</p>
              </div>
            )}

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
              disabled={isSubmitting || Boolean(pendingPrompt) || cooldownRemaining > 0}
              className={`h-12 w-full rounded-xl text-sm font-extrabold transition-colors cursor-pointer ${
                isValidAmount && !isSubmitting && !pendingPrompt
                  ? 'bg-[#00B4D8] text-[#061826] hover:bg-[#22C7E8]'
                  : 'bg-[#E9EFF4] text-slate-500 hover:bg-[#DDE6EE] dark:bg-white/10 dark:text-slate-400 dark:hover:bg-white/15'
              }`}
            >
              {isSubmitting ? 'Connecting…' : pendingPrompt ? 'Awaiting confirmation…' : cooldownRemaining > 0 ? `Wait ${cooldownRemaining}s` : 'Deposit'}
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
