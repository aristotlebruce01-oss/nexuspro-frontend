import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AuthUser, CurrencyCode } from '../types/betting';
import { apiRequest } from '../utils/api';

interface AuthSignupViewProps {
  initialMode?: 'login' | 'signup' | 'claim';
  lockedReferralCode: string | null;
  hasSuperAdmin: boolean;
  currency: CurrencyCode;
  onAuthSuccess: (user: AuthUser, token: string) => void;
  onBack: () => void;
}

export const AuthSignupView: React.FC<AuthSignupViewProps> = ({
  initialMode = 'login',
  lockedReferralCode,
  hasSuperAdmin,
  currency,
  onAuthSuccess,
  onBack,
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'claim'>(
    lockedReferralCode ? 'signup' : !hasSuperAdmin && initialMode === 'claim' ? 'claim' : initialMode
  );

  // Form fields
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(lockedReferralCode ?? '');
  const [referralCheck, setReferralCheck] = useState<{
    checked: boolean;
    valid: boolean;
  }>({ checked: false, valid: false });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (lockedReferralCode) {
      setReferralCode(lockedReferralCode);
      setMode('signup');
    } else {
      setMode(initialMode);
    }
  }, [lockedReferralCode, initialMode]);

  useEffect(() => {
    const code = (lockedReferralCode ?? referralCode).trim().toUpperCase();
    if (mode !== 'signup' || code.length < 3) {
      setReferralCheck({ checked: false, valid: false });
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiRequest<{
          valid: boolean;
        }>(`/api/auth/verify-referral?code=${encodeURIComponent(code)}`);
        if (!cancelled) {
          setReferralCheck({
            checked: true,
            valid: res.valid,
          });
        }
      } catch {
        if (!cancelled) setReferralCheck({ checked: false, valid: false });
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [referralCode, lockedReferralCode, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);

    try {
      if (mode === 'claim') {
        const res = await apiRequest<{ token: string; user: AuthUser }>(
          '/api/auth/claim-super-admin',
          {
            method: 'POST',
            body: {
              name,
              contact,
              password,
              currency,
            },
          }
        );
        onAuthSuccess(res.user, res.token);
        return;
      }

      if (mode === 'signup') {
        const finalCode = (lockedReferralCode ?? referralCode).trim().toUpperCase();
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/signup', {
          method: 'POST',
          body: {
            name,
            phone,
            email,
            password,
            confirmPassword,
            referralCode: finalCode,
            currency,
          },
        });
        onAuthSuccess(res.user, res.token);
        return;
      }

      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: { contact, password },
      });
      onAuthSuccess(res.user, res.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-5 py-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to sportsbook"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-[#121824] dark:text-slate-100 cursor-pointer"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </button>
        <div>
          <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
            {mode === 'claim'
              ? 'Setup Super Admin'
              : mode === 'signup'
                ? 'Create NexusPro Account'
                : 'Sign In to NexusPro'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'claim'
              ? 'One-time platform owner bootstrap'
              : mode === 'signup'
                ? 'Registration requires an Admin or Sub-Admin referral code'
                : 'Access your betting wallet, tickets, or staff console'}
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#121824]">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError(null);
          }}
          className={`h-9 rounded-lg text-xs font-bold cursor-pointer ${
            mode === 'login'
              ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setError(null);
          }}
          className={`h-9 rounded-lg text-xs font-bold cursor-pointer ${
            mode === 'signup'
              ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
          }`}
        >
          Sign Up
        </button>
      </div>

      {!hasSuperAdmin && mode !== 'claim' && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#00B4D8]/40 bg-sky-50 px-4 py-3 dark:border-[#00B4D8]/30 dark:bg-[#00B4D8]/10">
          <div className="text-xs text-slate-700 dark:text-slate-200">
            <strong className="font-bold">First-run setup:</strong> Claim the Super Admin account to
            onboard Admins &amp; Sub-Admins.
          </div>
          <button
            type="button"
            onClick={() => {
              setMode('claim');
              setError(null);
            }}
            className="shrink-0 rounded-lg bg-[#00B4D8] px-3 py-1.5 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
          >
            Claim Admin
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#121824]">
        <form onSubmit={handleSubmit} className="space-y-4">
          {(mode === 'signup' || mode === 'claim') && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kwame Boateng"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
            </div>
          )}

          {mode === 'signup' ? (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+233 55 123 4878"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="kwame@example.com"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Mobile Number or Email
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="+233 55 123 4878 or email"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
            />
          </div>

          {mode === 'signup' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Confirm Password
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
            </div>
          )}

          {mode === 'signup' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Referral Code (Required)
                </label>
                {lockedReferralCode && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#006B8F] dark:text-[#38BDF8]">
                    <Lock className="h-3 w-3" />
                    <span>Locked from link</span>
                  </span>
                )}
              </div>

              <div className="relative">
                <input
                  type="text"
                  required
                  readOnly={Boolean(lockedReferralCode)}
                  value={lockedReferralCode ?? referralCode}
                  onChange={(e) => {
                    if (!lockedReferralCode) {
                      setReferralCode(e.target.value.toUpperCase());
                    }
                  }}
                  placeholder="e.g. SUB_3021"
                  className={`h-11 w-full rounded-xl border px-3.5 font-mono-num text-sm font-extrabold tracking-wide focus:outline-none ${
                    lockedReferralCode
                      ? 'border-[#00B4D8] bg-sky-50/70 text-[#006B8F] cursor-not-allowed dark:border-[#00B4D8]/50 dark:bg-[#00B4D8]/10 dark:text-[#38BDF8]'
                      : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-[#006B8F] dark:border-white/10 dark:bg-[#0B0F17] dark:text-white'
                  }`}
                />
                {lockedReferralCode && (
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#006B8F] dark:text-[#38BDF8]" />
                )}
              </div>

              {referralCheck.checked && (
                <p
                  className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                    referralCheck.valid
                      ? 'text-[#006B8F] dark:text-[#38BDF8]'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {referralCheck.valid ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Referral code verified</span>
                    </>
                  ) : (
                    <span>Referral code not recognized. Ask an Admin or Sub-Admin for a valid code.</span>
                  )}
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00B4D8] text-sm font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] disabled:opacity-60 cursor-pointer"
          >
            {mode === 'claim' ? (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>{loading ? 'Creating Super Admin...' : 'Claim Super Admin Account'}</span>
              </>
            ) : mode === 'signup' ? (
              <>
                <UserPlus className="h-4 w-4" />
                <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                <span>{loading ? 'Signing In...' : 'Sign In'}</span>
              </>
            )}
          </button>
        </form>
      </section>
    </div>
  );
};
