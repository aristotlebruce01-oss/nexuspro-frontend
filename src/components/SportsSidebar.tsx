import React, { useState } from 'react';
import { Flame, Gamepad2, Globe, Search, Ticket, Trophy } from 'lucide-react';
import { MatchEvent, SportId, StoredBookingCode } from '../types/betting';

interface SportsSidebarProps {
  matches: MatchEvent[];
  selectedSport: SportId;
  onSelectSport: (sport: SportId) => void;
  selectedLeague: string | null;
  onSelectLeague: (league: string | null) => void;
  onLoadBookingCode: (code: string) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  savedBookingCodes: StoredBookingCode[];
}

const SPORT_OPTIONS: { id: SportId; label: string; icon: React.ReactNode }[] = [
  { id: 'all', label: 'All Sports', icon: <Globe className="h-4 w-4" /> },
  { id: 'football', label: 'Football', icon: <Trophy className="h-4 w-4" /> },
  { id: 'basketball', label: 'Basketball', icon: <Flame className="h-4 w-4" /> },
  { id: 'tennis', label: 'Tennis', icon: <Trophy className="h-4 w-4" /> },
  { id: 'esports', label: 'eSports', icon: <Gamepad2 className="h-4 w-4" /> },
];

export const SportsSidebar: React.FC<SportsSidebarProps> = ({
  matches,
  selectedSport,
  onSelectSport,
  selectedLeague,
  onSelectLeague,
  onLoadBookingCode,
  savedBookingCodes,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const leagues = Array.from(new Set(matches.map((m) => m.league)));

  const handleLoadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    const res = await onLoadBookingCode(codeInput.trim());
    setFeedback(res);
    if (res.ok) {
      setCodeInput('');
    }
  };

  return (
    <aside className="hidden lg:flex w-60 shrink-0 flex-col gap-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
        <h2 className="mb-3 text-xs font-bold text-slate-500 dark:text-slate-400">Sports</h2>
        <div className="flex flex-col gap-1">
          {SPORT_OPTIONS.map((sport) => {
            const count =
              sport.id === 'all'
                ? matches.length
                : matches.filter((m) => m.sport === sport.id).length;
            const active = selectedSport === sport.id && !selectedLeague;
            return (
              <button
                key={sport.id}
                type="button"
                onClick={() => {
                  onSelectSport(sport.id);
                  onSelectLeague(null);
                }}
                className={`flex h-10 items-center justify-between rounded-lg px-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {sport.icon}
                  <span className="truncate">{sport.label}</span>
                </span>
                <span
                  className={`font-mono-num text-xs ${
                    active ? 'opacity-85' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400">Popular Leagues</h2>
          {selectedLeague && (
            <button
              type="button"
              onClick={() => onSelectLeague(null)}
              className="text-xs font-semibold text-[#006B8F] hover:underline dark:text-[#38BDF8] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-col gap-1">
          {leagues.map((league) => {
            const count = matches.filter((m) => m.league === league).length;
            const active = selectedLeague === league;
            return (
              <button
                key={league}
                type="button"
                onClick={() => {
                  onSelectLeague(active ? null : league);
                  onSelectSport('all');
                }}
                className={`flex h-9 items-center justify-between rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white/15 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-200'
                }`}
              >
                <span className="truncate">{league}</span>
                <span className="font-mono-num text-[11px] opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
          <Ticket className="h-4 w-4 text-[#006B8F] dark:text-[#38BDF8]" />
          <span>Load Booking Code</span>
        </div>
        <p className="mb-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Enter a booking code to restore picks directly into your betslip.
        </p>
        <form onSubmit={handleLoadSubmit} className="flex flex-col gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. NP-EER15"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 font-mono-num text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#006B8F] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="h-9 rounded-lg bg-[#00B4D8] px-3 text-xs font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] whitespace-nowrap cursor-pointer"
          >
            Load Slip
          </button>
        </form>
        {feedback && (
          <p
            className={`mt-2 text-xs font-semibold ${
              feedback.ok ? 'text-[#006B8F] dark:text-[#38BDF8]' : 'text-rose-500'
            }`}
          >
            {feedback.message}
          </p>
        )}
        {savedBookingCodes.length > 0 && (
          <div className="mt-3 border-t border-slate-200 pt-3 dark:border-white/8">
            <div className="mb-1.5 text-[11px] text-slate-500">Saved booking codes:</div>
            <div className="flex flex-wrap gap-1.5">
              {savedBookingCodes.slice(0, 3).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={async () => {
                    const res = await onLoadBookingCode(item.code);
                    setFeedback(res);
                  }}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono-num text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#006B8F] hover:text-[#006B8F] dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-300 dark:hover:text-[#38BDF8] cursor-pointer"
                >
                  {item.code}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
