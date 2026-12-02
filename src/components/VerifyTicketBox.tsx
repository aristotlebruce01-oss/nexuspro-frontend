import React, { useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';

interface VerifyTicketBoxProps {
  onVerifyCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
}

export const VerifyTicketBox: React.FC<VerifyTicketBoxProps> = ({ onVerifyCode }) => {
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg('Enter a verify code to check.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    const result = await onVerifyCode(cleaned);
    setBusy(false);

    if (result.ok) {
      setCodeInput('');
    } else {
      setErrorMsg(result.error || `Code "${cleaned}" is not a verified winning match.`);
    }
  };

  return (
    <section
      aria-label="Verify ticket box"
      className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-[#006B8F] dark:text-[#38BDF8]" />
            <span>Verify Ticket</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Enter a verify code to confirm if a finished match won.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex w-full sm:w-auto items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Verify code (e.g. NX-7K4M2A)"
              aria-label="Verify ticket code"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 font-mono-num text-xs font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="h-10 shrink-0 rounded-xl bg-[#006B8F] px-4 text-xs font-extrabold text-white transition-colors hover:bg-[#005470] disabled:opacity-60 dark:bg-[#00B4D8] dark:text-[#061826] dark:hover:bg-[#22C7E8] whitespace-nowrap cursor-pointer"
          >
            {busy ? 'Checking...' : 'Verify Ticket'}
          </button>
        </form>
      </div>

      {errorMsg && (
        <p className="mt-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">{errorMsg}</p>
      )}
    </section>
  );
};
