import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Flame,
  Landmark,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Ticket,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  AuthUser,
  BetTicket,
  BoostedSpecial,
  CashierSettings,
  CommissionEntry,
  CurrencyCode,
  DepositLog,
  MatchEvent,
  PayoutAccount,
  PayoutChannel,
  SportId,
  UserRole,
} from '../types/betting';
import { apiRequest } from '../utils/api';
import { formatMoney, formatOdds } from '../utils/format';
import { getHalfTimeRemainingLabel } from '../utils/matchClock';
import { ensureMatchMarkets } from '../utils/sportyMarkets';

interface AdminDashboardViewProps {
  currentUser: AuthUser | null;
  authToken: string | null;
  hasSuperAdmin: boolean;
  matches: MatchEvent[];
  boostedSpecials: BoostedSpecial[];
  tickets: BetTicket[];
  currency: CurrencyCode;
  cashierSettings: CashierSettings;
  onUpdateCashierSettings: (next: CashierSettings) => void;
  onBack: () => void;
  onOpenAuth: (mode?: 'login' | 'signup' | 'claim') => void;
  onRefreshUser: (user: AuthUser) => void;
  onAddMatch: (match: MatchEvent) => void;
  onUpdateMatch: (match: MatchEvent) => void;
  onMatchControl: (
    matchId: string,
    action: 'start_live' | 'ht' | 'home_plus_1' | 'away_plus_1' | 'pause' | 'finish'
  ) => void;
  onSetMatchScore: (matchId: string, homeScore: number, awayScore: number, minute?: string) => void;
  onRefreshSportsbook: () => Promise<void> | void;
  onUpdateMatchOdds: (matchId: string, outcomeId: string, nextOdds: number) => void;
  onToggleMatchLive: (matchId: string) => void;
  onUpdateMatchScore: (matchId: string, side: 'home' | 'away', delta: number) => void;
  onDeleteMatch: (matchId: string) => void;
  onSettleTicketOutcome: (ticketId: string, result: 'won' | 'lost') => Promise<void> | void;
  onAddBoostedSpecial: (special: BoostedSpecial) => void;
  onRemoveBoostedSpecial: (id: string) => void;
  onResetSportsbook: () => void;
  onOpenWithdraw?: () => void;
}

type AdminSection =
  | 'commissions'
  | 'staff'
  | 'cashier'
  | 'payouts'
  | 'deposits'
  | 'fixtures'
  | 'settlement';

function roleLabel(role: UserRole): string {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  if (role === 'sub_admin') return 'Sub-Admin';
  return 'User';
}

function getDefaultLocalDateTime(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function formatEventDateTime(isoOrLocal?: string, fallback?: string): string {
  if (!isoOrLocal) return fallback || 'TBD';
  const parsed = new Date(isoOrLocal);
  if (Number.isNaN(parsed.getTime())) return fallback || isoOrLocal;
  const pad = (n: number) => String(n).padStart(2, '0');
  const d = pad(parsed.getDate());
  const m = pad(parsed.getMonth() + 1);
  const y = parsed.getFullYear();
  const hh = pad(parsed.getHours());
  const mm = pad(parsed.getMinutes());
  const ss = pad(parsed.getSeconds());
  return `${d}/${m}/${y}, ${hh}:${mm}:${ss}`;
}

function deriveDayBucket(isoOrLocal?: string): 'today' | 'tomorrow' {
  if (!isoOrLocal) return 'today';
  const parsed = new Date(isoOrLocal);
  if (Number.isNaN(parsed.getTime())) return 'today';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  ).getTime();
  return startOfTarget > startOfToday ? 'tomorrow' : 'today';
}

function deriveKickoffLabel(isoOrLocal?: string): string {
  if (!isoOrLocal) return 'Today 20:00';
  const parsed = new Date(isoOrLocal);
  if (Number.isNaN(parsed.getTime())) return 'Today 20:00';
  const pad = (n: number) => String(n).padStart(2, '0');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${parsed.getDate()} ${monthNames[parsed.getMonth()]} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  currentUser,
  authToken,
  hasSuperAdmin,
  matches,
  boostedSpecials,
  tickets,
  currency,
  cashierSettings,
  onUpdateCashierSettings,
  onBack,
  onOpenAuth,
  onRefreshUser,
  onAddMatch,
  onUpdateMatch,
  onMatchControl,
  onSetMatchScore,
  onRefreshSportsbook,
  onDeleteMatch,
  onSettleTicketOutcome,
  onAddBoostedSpecial,
  onRemoveBoostedSpecial,
  onResetSportsbook,
  onOpenWithdraw,
}) => {
  const isStaff =
    currentUser !== null &&
    (currentUser.role === 'super_admin' ||
      currentUser.role === 'admin' ||
      currentUser.role === 'sub_admin');

  const isAdminOrSuper =
    currentUser !== null &&
    (currentUser.role === 'super_admin' || currentUser.role === 'admin');
  const isSuperAdmin = currentUser?.role === 'super_admin';

  const [section, setSection] = useState<AdminSection>(
    currentUser?.role === 'sub_admin' ? 'commissions' : 'staff'
  );
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Backend-synced collections
  const [staffUsers, setStaffUsers] = useState<AuthUser[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [commissions, setCommissions] = useState<CommissionEntry[]>([]);
  const [todayCommission, setTodayCommission] = useState(0);
  const [allTimeCommission, setAllTimeCommission] = useState(0);
  const [referredUsers, setReferredUsers] = useState<AuthUser[]>([]);
  const [totalReferrals, setTotalReferrals] = useState(0);
  const [commissionRatePercent, setCommissionRatePercent] = useState<number>(
    currentUser?.role === 'sub_admin' ? 70 : 100
  );
  const [deposits, setDeposits] = useState<DepositLog[]>([]);
  const [recheckingDepositId, setRecheckingDepositId] = useState<string | null>(null);
  const [payoutAccounts, setPayoutAccounts] = useState<PayoutAccount[]>([]);
  const [adminTickets, setAdminTickets] = useState<BetTicket[]>([]);

  // Staff Main Balance top-up
  const [topupInput, setTopupInput] = useState('500');
  const [topupBusy, setTopupBusy] = useState(false);

  // Cashier Settings inputs
  const [minDepositInput, setMinDepositInput] = useState(String(cashierSettings.minDeposit));
  const [minWithdrawalInput, setMinWithdrawalInput] = useState(String(cashierSettings.minWithdrawal));
  const [cashierBusy, setCashierBusy] = useState(false);

  useEffect(() => {
    setMinDepositInput(String(cashierSettings.minDeposit));
    setMinWithdrawalInput(String(cashierSettings.minWithdrawal));
  }, [cashierSettings.minDeposit, cashierSettings.minWithdrawal]);

  // Staff onboarding form
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffContact, setNewStaffContact] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'admin' | 'sub_admin'>('sub_admin');
  const [newStaffCode, setNewStaffCode] = useState('');
  const [creatingStaff, setCreatingStaff] = useState(false);
  const loadConsoleInFlightRef = useRef(false);

  // Payout account form
  const [payoutChannel, setPayoutChannel] = useState<PayoutChannel>('mtn_momo');
  const [payoutName, setPayoutName] = useState('');
  const [payoutNumber, setPayoutNumber] = useState('');
  const [payoutProvider, setPayoutProvider] = useState('MTN Mobile Money');
  const [payoutPrimary, setPayoutPrimary] = useState(true);

  // Purge deposit logs
  const [purgeDays, setPurgeDays] = useState('30');

  // Fixture creation & filtering
  const [fixtureQuery, setFixtureQuery] = useState('');
  const [showCreateMatch, setShowCreateMatch] = useState(true);
  const [sport, setSport] = useState<Exclude<SportId, 'all'>>('football');
  const [league, setLeague] = useState('');
  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [homeCrest, setHomeCrest] = useState<string | undefined>(undefined);
  const [homeCrestName, setHomeCrestName] = useState('');
  const [awayCrest, setAwayCrest] = useState<string | undefined>(undefined);
  const [awayCrestName, setAwayCrestName] = useState('');
  const [startTimeInput, setStartTimeInput] = useState(getDefaultLocalDateTime);
  const [odds1, setOdds1] = useState('2.00');
  const [oddsX, setOddsX] = useState('3.20');
  const [odds2, setOdds2] = useState('3.00');
  const [targetHomeInput, setTargetHomeInput] = useState('0');
  const [targetAwayInput, setTargetAwayInput] = useState('0');
  const [refreshingEvents, setRefreshingEvents] = useState(false);

  // Inline Edit & Set Score modal states per match card
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [editLeague, setEditLeague] = useState('');
  const [editHomeTeam, setEditHomeTeam] = useState('');
  const [editAwayTeam, setEditAwayTeam] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editOdds1, setEditOdds1] = useState('2.00');
  const [editOddsX, setEditOddsX] = useState('3.20');
  const [editOdds2, setEditOdds2] = useState('3.00');
  const [editTargetHome, setEditTargetHome] = useState('0');
  const [editTargetAway, setEditTargetAway] = useState('0');
  const [editHomeCrest, setEditHomeCrest] = useState<string | undefined>(undefined);
  const [editAwayCrest, setEditAwayCrest] = useState<string | undefined>(undefined);

  const [scoringMatchId, setScoringMatchId] = useState<string | null>(null);
  const [scoreHomeInput, setScoreHomeInput] = useState('0');
  const [scoreAwayInput, setScoreAwayInput] = useState('0');
  const [scoreMinuteInput, setScoreMinuteInput] = useState("0'");
  const [clockNow, setClockNow] = useState(() => Date.now());

  const hasHtMatch = matches.some((m) => m.status === 'ht' || m.matchPhase === 'ht');
  useEffect(() => {
    if (section !== 'fixtures' || !hasHtMatch) return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [section, hasHtMatch]);

  // Boosted special form
  const [boostTitle, setBoostTitle] = useState('');
  const [boostLeague, setBoostLeague] = useState('Champions League');
  const [boostSelection, setBoostSelection] = useState('');
  const [boostStdOdds, setBoostStdOdds] = useState('2.20');
  const [boostNewOdds, setBoostNewOdds] = useState('2.85');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    if (currentUser?.role === 'sub_admin') {
      setSection('commissions');
    } else if (isAdminOrSuper) {
      setSection('staff');
    }
  }, [currentUser?.role, isAdminOrSuper]);

  const loadConsoleData = useCallback(async () => {
    if (!authToken || !isStaff || loadConsoleInFlightRef.current) return;
    loadConsoleInFlightRef.current = true;
    setErrorMsg(null);
    try {
      const [usersRes, comRes, depRes] = await Promise.all([
        apiRequest<{ users: AuthUser[] }>('/api/staff/users', { token: authToken }),
        apiRequest<{
          entries: CommissionEntry[];
          todayCommission: number;
          allTimeCommission: number;
          referredUsers: AuthUser[];
          totalReferrals?: number;
          commissionRatePercent?: number;
        }>('/api/subadmin/commissions', { token: authToken }),
        apiRequest<{ deposits: DepositLog[] }>('/api/deposits', { token: authToken }),
      ]);

      setStaffUsers(usersRes.users);
      setCommissions(comRes.entries);
      setTodayCommission(comRes.todayCommission);
      setAllTimeCommission(comRes.allTimeCommission);
      setReferredUsers(comRes.referredUsers);
      setTotalReferrals(comRes.totalReferrals ?? comRes.referredUsers.length);
      setCommissionRatePercent(
        comRes.commissionRatePercent ?? (currentUser?.role === 'sub_admin' ? 70 : 100)
      );
      setDeposits(depRes.deposits);

      if (isAdminOrSuper) {
        const [payRes, betsRes] = await Promise.all([
          apiRequest<{ accounts: PayoutAccount[] }>('/api/payout-accounts', {
            token: authToken,
          }),
          apiRequest<{ tickets: BetTicket[] }>('/api/admin/bets', {
            token: authToken,
          }),
        ]);
        setPayoutAccounts(payRes.accounts);
        setAdminTickets(betsRes.tickets);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load console data.');
    } finally {
      loadConsoleInFlightRef.current = false;
    }
  }, [authToken, isStaff, isAdminOrSuper, currentUser?.role]);

  useEffect(() => {
    loadConsoleData();
  }, [loadConsoleData]);

  const buildReferralUrl = (code?: string) => {
    if (!code) return '';
    return `${window.location.origin}/signup?ref=${encodeURIComponent(code)}`;
  };

  const handleCopyReferralLink = async (code?: string) => {
    const url = buildReferralUrl(code);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard fallback
    }
    showToast(`Copied referral link: ${url}`);
  };

  const handleStaffMainTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    const numeric = Number.parseFloat(topupInput);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setErrorMsg('Enter a valid positive top-up amount.');
      return;
    }
    setTopupBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/wallet/staff-topup', {
        method: 'POST',
        token: authToken,
        body: { amount: numeric },
      });
      onRefreshUser(res.user);
      await loadConsoleData();
      showToast(
        `Credited ${formatMoney(numeric, currency)} to your main stakeable balance.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Balance top-up failed.');
    } finally {
      setTopupBusy(false);
    }
  };

  const handleSaveCashierSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !isAdminOrSuper) return;
    const minDep = Number.parseFloat(minDepositInput);
    const minWith = Number.parseFloat(minWithdrawalInput);
    if (!Number.isFinite(minDep) || minDep <= 0 || !Number.isFinite(minWith) || minWith <= 0) {
      setErrorMsg('Minimum deposit and minimum withdrawal must be greater than 0.');
      return;
    }
    setCashierBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ settings: CashierSettings }>('/api/cashier-settings', {
        method: 'PUT',
        token: authToken,
        body: { minDeposit: minDep, minWithdrawal: minWith },
      });
      onUpdateCashierSettings(res.settings);
      showToast(
        `Cashier limits updated: Min Deposit ${formatMoney(res.settings.minDeposit, currency)} · Min Withdrawal ${formatMoney(res.settings.minWithdrawal, currency)}`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save cashier settings.');
    } finally {
      setCashierBusy(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || creatingStaff) return;
    setCreatingStaff(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/staff/users', {
        method: 'POST',
        token: authToken,
        body: {
          name: newStaffName,
          contact: newStaffContact,
          password: newStaffPassword,
          role: isSuperAdmin ? newStaffRole : 'sub_admin',
          referralCode: newStaffCode.trim() || undefined,
          currency,
        },
      });
      setNewStaffName('');
      setNewStaffContact('');
      setNewStaffPassword('');
      setNewStaffCode('');
      showToast(`Created ${roleLabel(res.user.role)} (${res.user.referralCode}).`);
      await loadConsoleData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create staff account.');
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleToggleUserActive = async (target: AuthUser) => {
    if (!authToken) return;
    setErrorMsg(null);
    try {
      await apiRequest(`/api/staff/users/${target.id}`, {
        method: 'PATCH',
        token: authToken,
        body: { isActive: !target.isActive },
      });
      showToast(`${target.name} ${target.isActive ? 'paused' : 'activated'}.`);
      await loadConsoleData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update user.');
    }
  };

  const handleDeleteUser = async (target: AuthUser) => {
    if (!authToken) return;
    setErrorMsg(null);
    try {
      await apiRequest(`/api/staff/users/${target.id}`, {
        method: 'DELETE',
        token: authToken,
      });
      setConfirmDeleteUserId(null);
      showToast(`Removed ${target.name}.`);
      await loadConsoleData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove user.');
    }
  };

  const handleSavePayoutAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ accounts: PayoutAccount[] }>('/api/payout-accounts', {
        method: 'POST',
        token: authToken,
        body: {
          channel: payoutChannel,
          accountName: payoutName,
          accountNumber: payoutNumber,
          bankOrNetwork: payoutProvider,
          isPrimary: payoutPrimary,
        },
      });
      setPayoutAccounts(res.accounts);
      setPayoutName('');
      setPayoutNumber('');
      showToast('Company settlement payout account saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save payout account.');
    }
  };

  const handleDeletePayout = async (id: string) => {
    if (!authToken) return;
    try {
      const res = await apiRequest<{ accounts: PayoutAccount[] }>(`/api/payout-accounts/${id}`, {
        method: 'DELETE',
        token: authToken,
      });
      setPayoutAccounts(res.accounts);
      showToast('Payout account removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove payout account.');
    }
  };

  const handleRecheckDeposit = async (depositId: string) => {
    if (!authToken || !isAdminOrSuper) return;
    setRecheckingDepositId(depositId);
    setErrorMsg(null);
    try {
      const result = await apiRequest<{
        status?: string;
        message?: string;
        deposit?: DepositLog;
      }>(`/api/deposits/${encodeURIComponent(depositId)}/verify-provider`, {
        method: 'POST',
        token: authToken,
      });
      if (result.deposit) {
        setDeposits((previous) => previous.map((deposit) =>
          deposit.id === depositId ? result.deposit! : deposit
        ));
      }
      showToast(result.message || `Payment status: ${result.status || 'pending'}`);
      await loadConsoleData();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to re-check this payment.');
    } finally {
      setRecheckingDepositId(null);
    }
  };

  const handlePurgeDeposits = async () => {
    if (!authToken || !isSuperAdmin) return;
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ clearedCount: number }>('/api/deposits/purge', {
        method: 'POST',
        token: authToken,
        body: { days: Number(purgeDays) },
      });
      showToast(
        `Archived ${res.clearedCount} historical deposit log(s). User balances remain intact.`
      );
      await loadConsoleData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to purge deposit logs.');
    }
  };

  const openTickets = useMemo(() => tickets.filter((t) => t.status === 'open'), [tickets]);
  const liveCount = useMemo(() => matches.filter((m) => m.isLive).length, [matches]);

  const filteredGlobalUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    if (!q) return staffUsers;
    return staffUsers.filter((u) =>
      `${u.name} ${u.contact} ${u.phone ?? ''} ${u.email ?? ''} ${u.referredByCode ?? ''} ${u.referralCode ?? ''} ${roleLabel(u.role)}`
        .toLowerCase()
        .includes(q)
    );
  }, [staffUsers, userSearchQuery]);

  const filteredMatches = useMemo(() => {
    const q = fixtureQuery.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter((m) =>
      `${m.homeTeam} ${m.awayTeam} ${m.league} ${m.country}`.toLowerCase().includes(q)
    );
  }, [matches, fixtureQuery]);

  const handleCrestUpload = (
    file: File | undefined,
    onLoaded: (dataUrl: string, fileName: string) => void
  ) => {
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Please select a PNG, JPG, or WEBP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Team crest must be 2MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setErrorMsg(null);
        onLoaded(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeTeam.trim() || !awayTeam.trim()) {
      setErrorMsg('Please enter both Home and Away team names.');
      return;
    }
    const hasDraw = sport === 'football';
    const o1 = Math.max(1.05, Number.parseFloat(odds1) || 2.0);
    const ox = Math.max(1.05, Number.parseFloat(oddsX) || 3.2);
    const o2 = Math.max(1.05, Number.parseFloat(odds2) || 3.0);

    const outcomes = hasDraw
      ? [
          { id: '1', label: homeTeam.trim(), shortLabel: '1', odds: Number(o1.toFixed(2)) },
          { id: 'x', label: 'Draw', shortLabel: 'X', odds: Number(ox.toFixed(2)) },
          { id: '2', label: awayTeam.trim(), shortLabel: '2', odds: Number(o2.toFixed(2)) },
        ]
      : [
          { id: '1', label: homeTeam.trim(), shortLabel: '1', odds: Number(o1.toFixed(2)) },
          { id: '2', label: awayTeam.trim(), shortLabel: '2', odds: Number(o2.toFixed(2)) },
        ];

    const startTimeIso = startTimeInput ? new Date(startTimeInput).toISOString() : new Date().toISOString();
    const targetHomeScore = Math.max(0, Number.parseInt(targetHomeInput, 10) || 0);
    const targetAwayScore = Math.max(0, Number.parseInt(targetAwayInput, 10) || 0);

    const created = ensureMatchMarkets(
      {
        id: `m-adm-${Date.now()}`,
        sport,
        league: league.trim() || 'Regional Premier',
        country: 'International',
        homeTeam: homeTeam.trim(),
        awayTeam: awayTeam.trim(),
        homeBadgeColor: '#006B8F',
        awayBadgeColor: '#0F172A',
        homeCrest,
        awayCrest,
        startTimeIso,
        status: 'open',
        isLive: false,
        dayBucket: deriveDayBucket(startTimeIso),
        startingNext: true,
        minute: "0'",
        homeScore: 0,
        awayScore: 0,
        targetHomeScore,
        targetAwayScore,
        kickoffLabel: deriveKickoffLabel(startTimeIso),
        hasDraw,
        totalMarketCount: 48,
        mainMarket: {
          id: '1x2',
          name: hasDraw ? 'Match Result (1X2)' : 'Match Winner',
          outcomes,
        },
        extraMarkets: [],
      },
      true
    );

    onAddMatch(created);
    setLeague('');
    setHomeTeam('');
    setAwayTeam('');
    setHomeCrest(undefined);
    setHomeCrestName('');
    setAwayCrest(undefined);
    setAwayCrestName('');
    setStartTimeInput(getDefaultLocalDateTime());
    setOdds1('2.00');
    setOddsX('3.20');
    setOdds2('3.00');
    setTargetHomeInput('0');
    setTargetAwayInput('0');
    showToast(`Created match event: ${created.homeTeam} vs ${created.awayTeam}`);
  };

  const openEditMatch = (m: MatchEvent) => {
    setScoringMatchId(null);
    setEditingMatchId(m.id);
    setEditLeague(m.league);
    setEditHomeTeam(m.homeTeam);
    setEditAwayTeam(m.awayTeam);
    setEditHomeCrest(m.homeCrest);
    setEditAwayCrest(m.awayCrest);
    if (m.startTimeIso) {
      const dt = new Date(m.startTimeIso);
      if (!Number.isNaN(dt.getTime())) {
        const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000);
        setEditStartTime(local.toISOString().slice(0, 16));
      } else {
        setEditStartTime(getDefaultLocalDateTime());
      }
    } else {
      setEditStartTime(getDefaultLocalDateTime());
    }
    const o1 = m.mainMarket.outcomes.find((o) => o.id === '1')?.odds ?? 2.0;
    const ox = m.mainMarket.outcomes.find((o) => o.id === 'x')?.odds ?? 3.2;
    const o2 = m.mainMarket.outcomes.find((o) => o.id === '2')?.odds ?? 3.0;
    setEditOdds1(o1.toFixed(2));
    setEditOddsX(ox.toFixed(2));
    setEditOdds2(o2.toFixed(2));
    setEditTargetHome(String(m.targetHomeScore ?? 0));
    setEditTargetAway(String(m.targetAwayScore ?? 0));
  };

  const handleSaveEditMatch = (m: MatchEvent) => {
    const o1 = Math.max(1.05, Number.parseFloat(editOdds1) || 2.0);
    const ox = Math.max(1.05, Number.parseFloat(editOddsX) || 3.2);
    const o2 = Math.max(1.05, Number.parseFloat(editOdds2) || 3.0);
    const nextStartIso = editStartTime ? new Date(editStartTime).toISOString() : m.startTimeIso;
    const targetHomeScore = Math.max(0, Number.parseInt(editTargetHome, 10) || 0);
    const targetAwayScore = Math.max(0, Number.parseInt(editTargetAway, 10) || 0);

    const outcomes = m.hasDraw
      ? [
          { id: '1', label: editHomeTeam.trim() || m.homeTeam, shortLabel: '1', odds: Number(o1.toFixed(2)) },
          { id: 'x', label: 'Draw', shortLabel: 'X', odds: Number(ox.toFixed(2)) },
          { id: '2', label: editAwayTeam.trim() || m.awayTeam, shortLabel: '2', odds: Number(o2.toFixed(2)) },
        ]
      : [
          { id: '1', label: editHomeTeam.trim() || m.homeTeam, shortLabel: '1', odds: Number(o1.toFixed(2)) },
          { id: '2', label: editAwayTeam.trim() || m.awayTeam, shortLabel: '2', odds: Number(o2.toFixed(2)) },
        ];

    onUpdateMatch(
      ensureMatchMarkets(
        {
          ...m,
          league: editLeague.trim() || m.league,
          homeTeam: editHomeTeam.trim() || m.homeTeam,
          awayTeam: editAwayTeam.trim() || m.awayTeam,
          homeCrest: editHomeCrest,
          awayCrest: editAwayCrest,
          startTimeIso: nextStartIso,
          targetHomeScore,
          targetAwayScore,
          dayBucket: nextStartIso ? deriveDayBucket(nextStartIso) : m.dayBucket,
          kickoffLabel: m.isLive
            ? 'Live'
            : nextStartIso
              ? deriveKickoffLabel(nextStartIso)
              : m.kickoffLabel,
          mainMarket: {
            ...m.mainMarket,
            outcomes,
          },
        },
        true
      )
    );
    setEditingMatchId(null);
    showToast('Updated match event.');
  };

  const openSetScore = (m: MatchEvent) => {
    setEditingMatchId(null);
    setScoringMatchId(m.id);
    setScoreHomeInput(String(m.homeScore ?? 0));
    setScoreAwayInput(String(m.awayScore ?? 0));
    setScoreMinuteInput(m.minute ?? "0'");
  };

  const handleSaveScore = (matchId: string) => {
    const h = Math.max(0, Number.parseInt(scoreHomeInput, 10) || 0);
    const a = Math.max(0, Number.parseInt(scoreAwayInput, 10) || 0);
    onSetMatchScore(matchId, h, a, scoreMinuteInput);
    setScoringMatchId(null);
    showToast('Updated match score.');
  };

  const handleRefreshEvents = async () => {
    setRefreshingEvents(true);
    await onRefreshSportsbook();
    setRefreshingEvents(false);
    showToast('Events refreshed.');
  };

  const handleCreateBoost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boostTitle.trim() || !boostSelection.trim()) return;
    const std = Math.max(1.1, Number.parseFloat(boostStdOdds) || 2.0);
    const bst = Math.max(std + 0.1, Number.parseFloat(boostNewOdds) || 2.5);

    onAddBoostedSpecial({
      id: `boost-adm-${Date.now()}`,
      matchId: matches[0]?.id ?? `m-boost-${Date.now()}`,
      sport: 'football',
      league: boostLeague.trim() || 'Featured',
      title: boostTitle.trim(),
      selectionLabel: boostSelection.trim(),
      standardOdds: Number(std.toFixed(2)),
      boostedOdds: Number(bst.toFixed(2)),
      expiresIn: '6h 00m',
    });

    setBoostTitle('');
    setBoostSelection('');
    showToast('Boosted special published.');
  };

  // Staff Access Gate if not signed in or signed in as regular User
  if (!isStaff) {
    return (
      <div className="mx-auto w-full max-w-xl py-6 space-y-5">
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
              Staff &amp; Admin Portal
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Restricted to Super Admin, Admin, and Sub-Admin accounts
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-4 dark:border-white/10 dark:bg-[#121824]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sky-50 text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          {currentUser?.role === 'user' ? (
            <>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Standard Player Account
              </h2>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                You are signed in as <strong>{currentUser.name}</strong> (User). Admin tools,
                commission ledgers, and demo testing balances are restricted to staff roles.
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {hasSuperAdmin ? 'Sign In to Staff Console' : 'Claim Initial Super Admin'}
              </h2>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {hasSuperAdmin
                  ? 'Sign in with your Super Admin, Admin, or Sub-Admin credentials to manage referrals, commissions, payout accounts, and matches.'
                  : 'Complete the one-time Super Admin setup to onboard Admins, issue Sub-Admin referral links, and configure payout accounts.'}
              </p>
            </>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenAuth(hasSuperAdmin ? 'login' : 'claim')}
              className="h-11 rounded-xl bg-[#00B4D8] px-6 text-sm font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
            >
              {hasSuperAdmin ? 'Sign In as Staff' : 'Setup Super Admin'}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-200 cursor-pointer"
            >
              Back to Sportsbook
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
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
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#006B8F] dark:text-[#00B4D8]" />
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                {roleLabel(currentUser.role)} Console
              </h1>
              <span className="rounded bg-[#00B4D8]/15 px-2 py-0.5 text-[11px] font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                {currentUser.name}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isSuperAdmin
                ? 'Full platform governance, cashier limits, 100% admin commission, staff onboarding, and log cleanup.'
                : currentUser.role === 'admin'
                  ? '100% deposit commission, Sub-Admin onboarding, global profiles, cashier settings, and live sportsbook control.'
                  : 'Personal referral link, 70% deposit commission ledger, total referrals, and match creation.'}
            </p>
          </div>
        </div>

        {isAdminOrSuper && (
          <button
            type="button"
            onClick={onResetSportsbook}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#121824] dark:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear Matches</span>
          </button>
        )}
      </div>

      {/* Toast & Error */}
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-[#00B4D8]/40 bg-sky-50 px-4 py-2.5 text-xs font-bold text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Referral Link + Total Referrals Card & Staff Main Balance Top-Up Card */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Domain-Based Referral Link + Total Referrals Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                Your Referral Code &amp; Link
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {currentUser.role === 'sub_admin'
                  ? 'Earn 70% commission on deposits from users registered via this link'
                  : 'Admins earn 100% commission on their deposits & referrals via this link'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-emerald-50 px-2.5 py-1 text-center dark:bg-emerald-500/15">
                <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Total Referrals
                </div>
                <div className="font-mono-num text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  {totalReferrals}
                </div>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono-num text-xs font-extrabold text-[#006B8F] dark:bg-[#0B0F17] dark:text-[#38BDF8]">
                {currentUser.referralCode}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={buildReferralUrl(currentUser.referralCode)}
              className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs text-slate-700 focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-300"
            />
            <button
              type="button"
              onClick={() => handleCopyReferralLink(currentUser.referralCode)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#00B4D8] px-3.5 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Referral Link</span>
            </button>
          </div>
        </section>

        {/* Staff Main Balance Top-Up (Strictly SuperAdmin, Admin & Sub-Admin — reflects on main screen & stakeable) */}
        <section className="rounded-2xl border border-white/10 bg-[#0D1B2E] p-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-white">
                Staff Main Balance Top-Up
              </div>
              <div className="text-[11px] text-slate-300">
                Tops up your main screen balance immediately for live &amp; pre-match stakes ({roleLabel(currentUser.role)} only)
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Main Balance
              </div>
              <div className="font-mono-num text-base font-extrabold text-[#00B4D8]">
                {formatMoney(currentUser.balance, currency)}
              </div>
            </div>
          </div>

          <form onSubmit={handleStaffMainTopup} className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="number"
              min="1"
              step="any"
              value={topupInput}
              onChange={(e) => setTopupInput(e.target.value)}
              placeholder="e.g. 500"
              className="h-10 min-w-[110px] flex-1 rounded-xl border border-white/15 bg-white/10 px-3 font-mono-num text-xs font-bold text-white placeholder:text-slate-400 focus:border-[#00B4D8] focus:outline-none"
            />
            <button
              type="submit"
              disabled={topupBusy}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#00B4D8] px-4 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] disabled:opacity-60 cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{topupBusy ? 'Topping up...' : 'Top Up Balance'}</span>
            </button>
            {onOpenWithdraw && (
              <button
                type="button"
                onClick={onOpenWithdraw}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 text-xs font-extrabold text-white hover:bg-[#166534] cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Withdraw MoMo</span>
              </button>
            )}
          </form>
        </section>
      </div>

      {/* Role-Filtered Console Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#121824]">
          {isAdminOrSuper && (
            <button
              type="button"
              onClick={() => setSection('staff')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                section === 'staff'
                  ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Staff &amp; Profiles</span>
            </button>
          )}

          {isAdminOrSuper && (
            <button
              type="button"
              onClick={() => setSection('cashier')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                section === 'cashier'
                  ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Cashier Settings</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSection('commissions')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
              section === 'commissions'
                ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Coins className="h-3.5 w-3.5" />
            <span>
              {currentUser.role === 'sub_admin'
                ? 'My Commissions (70%)'
                : 'Commissions (100%)'}
            </span>
          </button>

          {isAdminOrSuper && (
            <button
              type="button"
              onClick={() => setSection('payouts')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                section === 'payouts'
                  ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Landmark className="h-3.5 w-3.5" />
              <span>Payout Accounts</span>
            </button>
          )}

          {isAdminOrSuper && (
            <button
              type="button"
              onClick={() => setSection('deposits')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                section === 'deposits'
                  ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Deposit Logs ({deposits.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSection('fixtures')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
              section === 'fixtures'
                ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Fixtures ({liveCount} Live)</span>
          </button>

          {isAdminOrSuper && (
            <button
              type="button"
              onClick={() => setSection('settlement')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                section === 'settlement'
                  ? 'bg-[#006B8F] text-white dark:bg-[#00B4D8] dark:text-[#061826]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>Tickets ({openTickets.length})</span>
            </button>
          )}
        </div>

        {section === 'fixtures' && (
          <button
            type="button"
            onClick={() => setShowCreateMatch((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#00B4D8] px-4 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{showCreateMatch ? 'Close Form' : 'Add Match'}</span>
          </button>
        )}
      </div>

      {/* SECTION: STAFF & GLOBAL USER PROFILES (Super Admin & Admin) */}
      {section === 'staff' && isAdminOrSuper && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
            {/* Onboard Staff Form */}
            <form
              onSubmit={handleCreateStaff}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 dark:border-white/10 dark:bg-[#121824]"
            >
              <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
                <UserPlus className="h-4 w-4 text-[#006B8F] dark:text-[#00B4D8]" />
                <span>{isSuperAdmin ? 'Onboard Admin or Sub-Admin' : 'Onboard Sub-Admin'}</span>
              </div>

              {isSuperAdmin && (
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Role
                  </label>
                  <select
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value as 'admin' | 'sub_admin')}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                  >
                    <option value="sub_admin">Sub-Admin (70% Deposit Commission)</option>
                    <option value="admin">Admin (100% Commission, Matches &amp; Payouts)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g. Ama Serwaa"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Contact (Phone or Email)
                </label>
                <input
                  type="text"
                  required
                  value={newStaffContact}
                  onChange={(e) => setNewStaffContact(e.target.value)}
                  placeholder="+233 55 000 1122"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newStaffPassword}
                    onChange={(e) => setNewStaffPassword(e.target.value)}
                    placeholder="6+ chars"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Referral Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={newStaffCode}
                    onChange={(e) => setNewStaffCode(e.target.value.toUpperCase())}
                    placeholder="Leave blank to auto-generate"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingStaff}
                className="h-10 w-full rounded-xl bg-[#00B4D8] text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {creatingStaff ? 'Creating Account…' : 'Issue Account & Referral Code'}
              </button>
            </form>

            {/* Quick Cashier Limits Card */}
            <form
              onSubmit={handleSaveCashierSettings}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 dark:border-white/10 dark:bg-[#121824]"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
                    <SlidersHorizontal className="h-4 w-4 text-[#006B8F] dark:text-[#00B4D8]" />
                    <span>Cashier Settings</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Enforces main minimum deposit &amp; withdrawal limits across the sportsbook.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Minimum Deposit ({currency})
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={minDepositInput}
                    onChange={(e) => setMinDepositInput(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-extrabold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Minimum Withdrawal ({currency})
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={minWithdrawalInput}
                    onChange={(e) => setMinWithdrawalInput(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-extrabold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={cashierBusy}
                className="h-10 w-full rounded-xl bg-[#006B8F] text-xs font-extrabold text-white hover:bg-[#005875] dark:bg-[#00B4D8] dark:text-[#061826] dark:hover:bg-[#22C7E8] disabled:opacity-60 cursor-pointer"
              >
                {cashierBusy ? 'Saving Limits...' : 'Update Main Deposit & Withdrawal Limits'}
              </button>
            </form>
          </div>

          {/* Global User Profiles Table */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-white/10 dark:bg-[#121824]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  Global User Profiles ({filteredGlobalUsers.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Staff overview of user contact details, balances and referral ownership
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="Search user, contact, referral..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs font-medium text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-white/10">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-400">
                    <th className="px-3.5 py-2.5">User</th>
                    <th className="px-3.5 py-2.5">Contact</th>
                    <th className="px-3.5 py-2.5">Referral Used</th>
                    <th className="px-3.5 py-2.5">Balance</th>
                    <th className="px-3.5 py-2.5">Role</th>
                    <th className="px-3.5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/8">
                  {filteredGlobalUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        No matching user profiles found.
                      </td>
                    </tr>
                  ) : (
                    filteredGlobalUsers.map((u) => {
                      const canModify =
                        u.id !== currentUser.id &&
                        (isSuperAdmin || (u.role !== 'super_admin' && u.role !== 'admin'));
                      return (
                        <tr
                          key={u.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                        >
                          <td className="px-3.5 py-3">
                            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                              <span>{u.name}</span>
                              {!u.isActive && (
                                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                                  Paused
                                </span>
                              )}
                            </div>
                            {u.referralCode && (
                              <div className="mt-0.5 font-mono-num text-[10px] text-slate-400">
                                Own Code: {u.referralCode}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-slate-600 dark:text-slate-300">
                            <div className="font-mono-num">{u.phone ?? u.contact}</div>
                            {u.email && u.email !== (u.phone ?? u.contact) && (
                              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {u.email}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {u.referredByCode ? (
                              <span className="rounded bg-sky-50 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]">
                                {u.referredByCode}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">Direct</span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 font-mono-num font-extrabold text-slate-900 dark:text-white">
                            {formatMoney(u.balance, u.currency)}
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#006B8F] dark:bg-white/10 dark:text-[#38BDF8]">
                              {roleLabel(u.role)}
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {u.referralCode &&
                                (u.role === 'admin' ||
                                  u.role === 'sub_admin' ||
                                  u.role === 'super_admin') && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyReferralLink(u.referralCode)}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-[#006B8F] hover:bg-sky-50 dark:border-white/10 dark:bg-[#0B0F17] dark:text-[#38BDF8] cursor-pointer"
                                  >
                                    <Copy className="h-3 w-3" />
                                    <span>Copy Link</span>
                                  </button>
                                )}

                              {canModify && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUserActive(u)}
                                    className="h-8 rounded-lg border border-slate-200 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
                                  >
                                    {u.isActive ? 'Pause' : 'Activate'}
                                  </button>
                                  {confirmDeleteUserId === u.id ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteUser(u)}
                                        className="h-8 rounded-lg bg-rose-600 px-2.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUserId(null)}
                                        className="h-8 rounded-lg border border-slate-200 px-2 text-[11px] font-bold text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(u.id)}
                                      aria-label={`Delete ${u.name}`}
                                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>Delete</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION: CASHIER SETTINGS (Super Admin & Admin) */}
      {section === 'cashier' && isAdminOrSuper && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-white/10 dark:bg-[#121824]">
          <div>
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              Cashier Settings
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Set the main Minimum Deposit and Minimum Withdrawal amounts. Changes take effect immediately across the main Deposit page and Wallet cashier.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/10 dark:bg-[#0B0F17]">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Active Minimum Deposit
              </div>
              <div className="mt-1 font-mono-num text-xl font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                {formatMoney(cashierSettings.minDeposit, currency)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-white/10 dark:bg-[#0B0F17]">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Active Minimum Withdrawal
              </div>
              <div className="mt-1 font-mono-num text-xl font-extrabold text-slate-900 dark:text-white">
                {formatMoney(cashierSettings.minWithdrawal, currency)}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveCashierSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Minimum Deposit ({currency})
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={minDepositInput}
                  onChange={(e) => setMinDepositInput(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-extrabold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Minimum Withdrawal ({currency})
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={minWithdrawalInput}
                  onChange={(e) => setMinWithdrawalInput(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-extrabold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>
            </div>

            {cashierSettings.updatedAt && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Last updated {new Date(cashierSettings.updatedAt).toLocaleString()}
                {cashierSettings.updatedBy ? ` by ${cashierSettings.updatedBy}` : ''}
              </p>
            )}

            <button
              type="submit"
              disabled={cashierBusy}
              className="h-11 w-full rounded-xl bg-[#00B4D8] text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] disabled:opacity-60 cursor-pointer"
            >
              {cashierBusy ? 'Saving Cashier Settings...' : 'Save Cashier Settings'}
            </button>
          </form>
        </div>
      )}

      {/* SECTION: COMMISSIONS (Admin 100% / Sub-Admin 70% Ledger + Total Referrals) */}
      {section === 'commissions' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Today&apos;s Commission ({commissionRatePercent}%)
              </div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                {formatMoney(todayCommission, currency)}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                All-Time Commission ({commissionRatePercent}%)
              </div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatMoney(allTimeCommission, currency)}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Referrals
              </div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {totalReferrals}
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            {/* Dated Commission Ledger */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#121824]">
              <h2 className="mb-3 font-display text-sm font-extrabold text-slate-900 dark:text-white">
                Dated Deposit Commission Ledger ({commissionRatePercent}% Share)
              </h2>
              {commissions.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {currentUser.role === 'sub_admin'
                    ? 'No referral deposits recorded yet. Share your referral link to earn 70% on player deposits.'
                    : 'No deposit commissions recorded yet. Admins earn 100% on their deposits and referral deposits.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-white/8">
                  {commissions.map((c) => {
                    const sharePct = Math.round((c.commissionRate || 0) * 100);
                    return (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {c.userName} ·{' '}
                            <span className="font-mono-num font-normal text-slate-500">
                              {c.userContact}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {new Date(c.createdAt).toLocaleString()} · Deposit:{' '}
                            {formatMoney(c.depositAmount, c.currency)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono-num font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                            +{formatMoney(c.commissionAmount, c.currency)}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400">
                            {sharePct}% share
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Referred Users */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#121824]">
              <h2 className="mb-3 font-display text-sm font-extrabold text-slate-900 dark:text-white">
                Referred User Details ({referredUsers.length})
              </h2>
              {referredUsers.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No users registered with your referral link yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/80 dark:divide-white/8">
                  {referredUsers.map((ru) => (
                    <div key={ru.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{ru.name}</div>
                        <div className="text-[11px] text-slate-500">{ru.contact}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num font-bold text-slate-900 dark:text-white">
                          {formatMoney(ru.balance, ru.currency)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(ru.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SECTION: COMPANY PAYOUT ACCOUNTS (Super Admin & Admin) */}
      {section === 'payouts' && isAdminOrSuper && (
        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <form
            onSubmit={handleSavePayoutAccount}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 dark:border-white/10 dark:bg-[#121824]"
          >
            <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Add Company Settlement Account
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure MTN MoMo, Telecel Cash, or Bank accounts to receive gateway settlements.
            </p>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Channel
              </label>
              <select
                value={payoutChannel}
                onChange={(e) => {
                  const next = e.target.value as PayoutChannel;
                  setPayoutChannel(next);
                  setPayoutProvider(
                    next === 'mtn_momo'
                      ? 'MTN Mobile Money'
                      : next === 'telecel_cash'
                        ? 'Telecel Cash'
                        : 'Commercial Bank'
                  );
                }}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              >
                <option value="mtn_momo">MTN MoMo</option>
                <option value="telecel_cash">Telecel Cash</option>
                <option value="bank">Bank Account</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Provider / Bank Name
              </label>
              <input
                type="text"
                required
                value={payoutProvider}
                onChange={(e) => setPayoutProvider(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Account Name
              </label>
              <input
                type="text"
                required
                value={payoutName}
                onChange={(e) => setPayoutName(e.target.value)}
                placeholder="NexusPro Operations Ltd"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                MoMo Number / Account Number
              </label>
              <input
                type="text"
                required
                value={payoutNumber}
                onChange={(e) => setPayoutNumber(e.target.value)}
                placeholder="055 123 4878 or IBAN/Acct"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={payoutPrimary}
                onChange={(e) => setPayoutPrimary(e.target.checked)}
                className="h-4 w-4 accent-[#00B4D8]"
              />
              <span>Set as primary settlement account</span>
            </label>

            <button
              type="submit"
              className="h-10 w-full rounded-xl bg-[#00B4D8] text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
            >
              Save Settlement Account
            </button>
          </form>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-white/10 dark:bg-[#121824]">
            <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Configured Payout Accounts ({payoutAccounts.length})
            </h2>
            {payoutAccounts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No settlement accounts configured yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {payoutAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-white/10 dark:bg-[#0B0F17]"
                  >
                    <div className="flex items-center gap-3">
                      {acc.channel === 'bank' ? (
                        <Building2 className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />
                      ) : (
                        <Smartphone className="h-5 w-5 text-[#006B8F] dark:text-[#38BDF8]" />
                      )}
                      <div>
                        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                          <span>{acc.bankOrNetwork}</span>
                          {acc.isPrimary && (
                            <span className="rounded bg-[#00B4D8]/20 px-1.5 py-0.5 text-[10px] font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                              Primary
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">
                          {acc.accountName} · <strong className="font-mono-num">{acc.accountNumber}</strong>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Updated by {acc.updatedBy} · {new Date(acc.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeletePayout(acc.id)}
                      aria-label="Remove payout account"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION: DEPOSIT LOGS & SUPER ADMIN CLEANUP */}
      {section === 'deposits' && isAdminOrSuper && (
        <div className="space-y-4">
          {isSuperAdmin && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121824]">
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Super Admin Deposit Log Cleanup
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Soft-delete historical deposit logs beyond a timeframe without altering user
                  balances
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Purge timeframe"
                  value={purgeDays}
                  onChange={(e) => setPurgeDays(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 dark:border-white/10 dark:bg-[#0B0F17] dark:text-slate-200"
                >
                  <option value="7">Older than 7 days</option>
                  <option value="30">Older than 30 days</option>
                  <option value="90">Older than 90 days</option>
                  <option value="0">All current logs</option>
                </select>
                <button
                  type="button"
                  onClick={handlePurgeDeposits}
                  className="h-9 rounded-lg bg-rose-600 px-3.5 text-xs font-extrabold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Clear Logs
                </button>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#121824]">
            <h2 className="mb-3 font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Deposit Transaction Logs ({deposits.length})
            </h2>
            {deposits.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No active deposit logs.</p>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-white/8">
                {deposits.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                        <span>
                          {d.userName}{' '}
                          <span className="font-mono-num font-normal text-slate-500">
                            ({d.userContact})
                          </span>
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            d.status === 'pending'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : d.status === 'failed'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                          }`}
                        >
                          {d.status ?? 'completed'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(d.createdAt).toLocaleString()} · {d.methodLabel} · {d.phoneOrRef}
                        {d.providerReference && <> · Ref: {d.providerReference}</>}
                        {d.providerIntentId && <> · Intent: {d.providerIntentId}</>}
                        {d.providerStatus && <> · Provider: {d.providerStatus}</>}
                        {d.referralCodeUsed && <> · Code: {d.referralCodeUsed}</>}
                      </div>
                      {d.failureReason && (
                        <div className="mt-1 max-w-xl text-[11px] text-rose-600 dark:text-rose-300">
                          Reason: {d.failureReason}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-right">
                      {d.status === 'pending' && (
                        <button
                          type="button"
                          disabled={recheckingDepositId === d.id}
                          onClick={() => void handleRecheckDeposit(d.id)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-[10px] font-extrabold text-slate-700 disabled:opacity-60 dark:border-white/15 dark:text-slate-200"
                        >
                          {recheckingDepositId === d.id ? 'Checking…' : 'Re-check'}
                        </button>
                      )}
                      <div className="font-mono-num font-extrabold text-[#006B8F] dark:text-[#38BDF8]">
                        +{formatMoney(d.amount, d.currency)}
                      </div>
                      {d.status === 'completed' && d.commissionAmount > 0 && (
                        <div className="text-[10px] font-semibold text-slate-400">
                          {d.commissionRate >= 0.99 ? 'Admin 100%' : 'Sub-Admin 70%'}:{' '}
                          {formatMoney(d.commissionAmount, d.currency)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION: FIXTURES & ODDS (All staff can create matches; Admin/Super Admin manage live engine) */}
      {section === 'fixtures' && (
        <div className="mx-auto max-w-2xl space-y-6">
          {showCreateMatch && (
            <form
              onSubmit={handleCreateMatch}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-[#1E2B48] dark:bg-[#111528] shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  <Plus className="h-4.5 w-4.5 text-[#006B8F] dark:text-[#38BDF8]" />
                  <span>New Match Event</span>
                </div>
              </div>

              {/* SPORT */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                  SPORT
                </label>
                <select
                  value={sport}
                  onChange={(e) => setSport(e.target.value as Exclude<SportId, 'all'>)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#171C34] dark:text-white"
                >
                  <option value="football">Football</option>
                  <option value="basketball">Basketball</option>
                  <option value="tennis">Tennis</option>
                  <option value="esports">eSports</option>
                </select>
              </div>

              {/* LEAGUE */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                  LEAGUE
                </label>
                <input
                  type="text"
                  value={league}
                  onChange={(e) => setLeague(e.target.value)}
                  placeholder="e.g. Regional Premier"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#171C34] dark:text-white"
                />
              </div>

              {/* HOME & AWAY */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                    HOME
                  </label>
                  <input
                    type="text"
                    required
                    value={homeTeam}
                    onChange={(e) => setHomeTeam(e.target.value)}
                    placeholder="Home team"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#171C34] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                    AWAY
                  </label>
                  <input
                    type="text"
                    required
                    value={awayTeam}
                    onChange={(e) => setAwayTeam(e.target.value)}
                    placeholder="Away team"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#171C34] dark:text-white"
                  />
                </div>
              </div>

              {/* HOME TEAM CREST */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#25314F] dark:bg-[#141A31]">
                <div className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                  HOME TEAM CREST
                </div>
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-slate-200/70 text-[10px] font-semibold text-slate-500 dark:border-white/15 dark:bg-[#1E243B] dark:text-slate-400">
                    {homeCrest ? (
                      <img src={homeCrest} alt="Home crest preview" className="h-full w-full object-cover" />
                    ) : (
                      <span>No crest</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex h-8 cursor-pointer items-center justify-center rounded-md bg-[#00B4D8] px-3 text-xs font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8]">
                        <span>Choose File</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            handleCrestUpload(file, (url, name) => {
                              setHomeCrest(url);
                              setHomeCrestName(name);
                            });
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <span className="truncate text-xs text-slate-600 dark:text-slate-300">
                        {homeCrestName || 'no file selected'}
                      </span>
                      {homeCrest && (
                        <button
                          type="button"
                          onClick={() => {
                            setHomeCrest(undefined);
                            setHomeCrestName('');
                          }}
                          className="text-xs font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      PNG, JPG or WEBP · max 2MB
                    </p>
                  </div>
                </div>
              </div>

              {/* AWAY TEAM CREST */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#25314F] dark:bg-[#141A31]">
                <div className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                  AWAY TEAM CREST
                </div>
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-slate-200/70 text-[10px] font-semibold text-slate-500 dark:border-white/15 dark:bg-[#1E243B] dark:text-slate-400">
                    {awayCrest ? (
                      <img src={awayCrest} alt="Away crest preview" className="h-full w-full object-cover" />
                    ) : (
                      <span>No crest</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex h-8 cursor-pointer items-center justify-center rounded-md bg-[#00B4D8] px-3 text-xs font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8]">
                        <span>Choose File</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            handleCrestUpload(file, (url, name) => {
                              setAwayCrest(url);
                              setAwayCrestName(name);
                            });
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <span className="truncate text-xs text-slate-600 dark:text-slate-300">
                        {awayCrestName || 'no file selected'}
                      </span>
                      {awayCrest && (
                        <button
                          type="button"
                          onClick={() => {
                            setAwayCrest(undefined);
                            setAwayCrestName('');
                          }}
                          className="text-xs font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      PNG, JPG or WEBP · max 2MB
                    </p>
                  </div>
                </div>
              </div>

              {/* MATCH START TIME */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 dark:border-[#25314F] dark:bg-[#131C33]">
                <label className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                  <Clock className="h-3.5 w-3.5" />
                  <span>MATCH START TIME</span>
                </label>
                <input
                  type="datetime-local"
                  value={startTimeInput}
                  onChange={(e) => setStartTimeInput(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono-num text-sm font-semibold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#1A203A] dark:text-white dark:[color-scheme:dark]"
                />
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Set any date/time you want, including 1:00 PM, 7:00 PM or 11:30 PM. The selected
                  local time is stored consistently for the server.
                </p>
              </div>

              {/* HOME / DRAW / AWAY ODDS */}
              <div className={`grid gap-3 ${sport === 'football' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                    HOME ODDS
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.05"
                    value={odds1}
                    onChange={(e) => setOdds1(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-bold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#171C34] dark:text-white"
                  />
                </div>

                {sport === 'football' && (
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                      DRAW ODDS
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1.05"
                      value={oddsX}
                      onChange={(e) => setOddsX(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-bold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#171C34] dark:text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                    AWAY ODDS
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.05"
                    value={odds2}
                    onChange={(e) => setOdds2(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-bold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#171C34] dark:text-white"
                  />
                </div>
              </div>

              {/* PLANNED FINAL SCORE (PACED ACROSS 94-95 MINS) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 dark:border-[#25314F] dark:bg-[#141A31]">
                <div className="text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
                  TARGET FINAL SCORE (AUTO-PACED ACROSS 94–95 MINS)
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      HOME FINAL GOALS
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={targetHomeInput}
                      onChange={(e) => setTargetHomeInput(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#1A203A] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      AWAY FINAL GOALS
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={targetAwayInput}
                      onChange={(e) => setTargetAwayInput(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-[#00B4D8] focus:outline-none dark:border-[#273454] dark:bg-[#1A203A] dark:text-white"
                    />
                  </div>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Match starts at 0 : 0 and scores these goals naturally across both halves before
                  finishing at FT.
                </p>
              </div>

              <button
                type="submit"
                className="h-12 w-full rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#0284C7] text-sm font-extrabold text-[#061826] transition-opacity hover:opacity-95 cursor-pointer"
              >
                Create Event
              </button>
            </form>
          )}

          {/* Events Header & Filter */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Events ({filteredMatches.length})
              </h2>
              <button
                type="button"
                onClick={handleRefreshEvents}
                aria-label="Refresh events"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-[#121824] dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${refreshingEvents ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={fixtureQuery}
                onChange={(e) => setFixtureQuery(e.target.value)}
                placeholder="Filter events by team or league..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs font-medium text-slate-900 focus:border-[#006B8F] focus:outline-none dark:border-[#273454] dark:bg-[#111528] dark:text-white"
              />
            </div>
          </div>

          {/* Events Cards */}
          <div className="space-y-3.5">
            {filteredMatches.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-[#1E2B48] dark:bg-[#111528] dark:text-slate-400">
                No match events created yet. Use the form above to create your first match event.
              </div>
            ) : (
              filteredMatches.map((m) => {
                const statusLabel =
                  m.status ?? (m.isLive ? 'live' : 'open');
                const homeOutcome = m.mainMarket.outcomes.find((o) => o.id === '1');
                const drawOutcome = m.mainMarket.outcomes.find((o) => o.id === 'x');
                const awayOutcome = m.mainMarket.outcomes.find((o) => o.id === '2');
                const sportTitle = m.sport.charAt(0).toUpperCase() + m.sport.slice(1);
                const isEditing = editingMatchId === m.id;
                const isScoring = scoringMatchId === m.id;

                return (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 dark:border-[#1E2B48] dark:bg-[#111528]"
                  >
                    {/* Sport · League + Status */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#006B8F] dark:text-[#0EA5E9]">
                        {sportTitle} · {m.league}
                      </span>
                      <span
                        className={`font-semibold lowercase ${
                          statusLabel === 'live'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : statusLabel === 'ht' || statusLabel === 'paused'
                              ? 'text-amber-600 dark:text-amber-400'
                              : statusLabel === 'finished'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    {/* Teams Matchup */}
                    <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                      {m.homeCrest && (
                        <img
                          src={m.homeCrest}
                          alt={`${m.homeTeam} crest`}
                          className="h-5 w-5 rounded-full object-cover border border-slate-200 dark:border-white/15"
                        />
                      )}
                      <span>{m.homeTeam}</span>
                      <span className="text-xs font-medium text-slate-400">vs</span>
                      <span>{m.awayTeam}</span>
                      {m.awayCrest && (
                        <img
                          src={m.awayCrest}
                          alt={`${m.awayTeam} crest`}
                          className="h-5 w-5 rounded-full object-cover border border-slate-200 dark:border-white/15"
                        />
                      )}
                    </div>

                    {/* Start Time */}
                    <div className="flex items-center gap-1.5 font-mono-num text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>{formatEventDateTime(m.startTimeIso, m.kickoffLabel)}</span>
                    </div>

                    {/* Score & Minute */}
                    <div className="flex flex-wrap items-center gap-2 font-mono-num">
                      <span className="text-base font-extrabold text-amber-500 dark:text-[#FBBF24]">
                        {m.homeScore ?? 0} : {m.awayScore ?? 0}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        · {m.minute ?? "0'"}
                      </span>
                      {statusLabel === 'ht' && (
                        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          · resumes 46&apos; in {getHalfTimeRemainingLabel(m, clockNow) ?? '15m 00s'}
                        </span>
                      )}
                      {m.status === 'live' && m.matchPhase === 'first_half' && (
                        <span className="text-[11px] font-medium text-slate-400">
                          (+{m.firstHalfExtra ?? 3} ET)
                        </span>
                      )}
                      {m.status === 'live' && m.matchPhase === 'second_half' && (
                        <span className="text-[11px] font-medium text-slate-400">
                          (+{m.secondHalfExtra ?? 4} ET)
                        </span>
                      )}
                      {isAdminOrSuper &&
                        ((m.targetHomeScore ?? 0) > 0 || (m.targetAwayScore ?? 0) > 0) && (
                          <span className="rounded bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-[#006B8F] dark:bg-[#00B4D8]/15 dark:text-[#38BDF8]">
                            Target FT: {m.targetHomeScore ?? 0} : {m.targetAwayScore ?? 0}
                          </span>
                        )}
                      {m.status === 'finished' && m.verifiedWin && m.verifyCode && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(m.verifyCode!).catch(() => {});
                            showToast(`Copied verify code ${m.verifyCode}`);
                          }}
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 cursor-pointer"
                          title="Copy verify code"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          <span>Verify: {m.verifyCode}</span>
                          <Copy className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {/* 3-Column Odds Row */}
                    <div
                      className={`grid gap-2 text-center font-mono-num text-xs font-semibold text-slate-700 dark:text-slate-200 ${
                        drawOutcome ? 'grid-cols-3' : 'grid-cols-2'
                      }`}
                    >
                      <div>Home {homeOutcome ? formatOdds(homeOutcome.odds) : '-'}</div>
                      {drawOutcome && <div>Draw {formatOdds(drawOutcome.odds)}</div>}
                      <div>Away {awayOutcome ? formatOdds(awayOutcome.odds) : '-'}</div>
                    </div>

                    {/* 2x3 Live Control Grid (Admin & Super Admin) */}
                    {isAdminOrSuper && (
                      <>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onMatchControl(m.id, 'start_live')}
                            className="h-9 rounded-lg bg-emerald-50 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-[#0E2F36] dark:text-[#34D399] dark:hover:bg-[#123D46] cursor-pointer"
                          >
                            Start live
                          </button>
                          <button
                            type="button"
                            onClick={() => onMatchControl(m.id, 'ht')}
                            className="h-9 rounded-lg bg-amber-50 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-[#32291E] dark:text-[#FBBF24] dark:hover:bg-[#403425] cursor-pointer"
                          >
                            HT
                          </button>
                          <button
                            type="button"
                            onClick={() => onMatchControl(m.id, 'home_plus_1')}
                            className="h-9 rounded-lg bg-indigo-50 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-[#262346] dark:text-slate-100 dark:hover:bg-[#312D58] cursor-pointer"
                          >
                            Home +1
                          </button>
                          <button
                            type="button"
                            onClick={() => onMatchControl(m.id, 'away_plus_1')}
                            className="h-9 rounded-lg bg-indigo-50 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-[#262346] dark:text-slate-100 dark:hover:bg-[#312D58] cursor-pointer"
                          >
                            Away +1
                          </button>
                          <button
                            type="button"
                            onClick={() => onMatchControl(m.id, 'pause')}
                            className="h-9 rounded-lg bg-amber-50/80 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-[#2A231E] dark:text-[#F59E0B] dark:hover:bg-[#362D27] cursor-pointer"
                          >
                            Pause
                          </button>
                          <button
                            type="button"
                            onClick={() => onMatchControl(m.id, 'finish')}
                            className="h-9 rounded-lg bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:bg-[#341A2E] dark:text-[#F43F5E] dark:hover:bg-[#44213C] cursor-pointer"
                          >
                            Finish Match
                          </button>
                        </div>

                        {/* Bottom Action Row: Edit | Set score | Delete */}
                        <div className="flex items-center gap-4 pt-1 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => (isEditing ? setEditingMatchId(null) : openEditMatch(m))}
                            className="inline-flex items-center gap-1.5 text-[#006B8F] hover:underline dark:text-[#38BDF8] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => (isScoring ? setScoringMatchId(null) : openSetScore(m))}
                            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            <span>Set score</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMatch(m.id)}
                            className="inline-flex items-center gap-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </>
                    )}

                    {/* Inline Set Score Panel */}
                    {isScoring && isAdminOrSuper && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5 dark:border-[#273454] dark:bg-[#171C34]">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                          <span>Set Exact Score &amp; Minute</span>
                          <button
                            type="button"
                            onClick={() => setScoringMatchId(null)}
                            className="text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Home Score
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={scoreHomeInput}
                              onChange={(e) => setScoreHomeInput(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Away Score
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={scoreAwayInput}
                              onChange={(e) => setScoreAwayInput(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Minute
                            </label>
                            <input
                              type="text"
                              value={scoreMinuteInput}
                              onChange={(e) => setScoreMinuteInput(e.target.value)}
                              placeholder="45'"
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSaveScore(m.id)}
                          className="h-9 w-full rounded-lg bg-[#00B4D8] text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
                        >
                          Save Score
                        </button>
                      </div>
                    )}

                    {/* Inline Edit Event Panel */}
                    {isEditing && isAdminOrSuper && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3 dark:border-[#273454] dark:bg-[#171C34]">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                          <span>Edit Match Event</span>
                          <button
                            type="button"
                            onClick={() => setEditingMatchId(null)}
                            className="text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              League
                            </label>
                            <input
                              type="text"
                              value={editLeague}
                              onChange={(e) => setEditLeague(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Start Time
                            </label>
                            <input
                              type="datetime-local"
                              value={editStartTime}
                              onChange={(e) => setEditStartTime(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white dark:[color-scheme:dark]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Home Team
                            </label>
                            <input
                              type="text"
                              value={editHomeTeam}
                              onChange={(e) => setEditHomeTeam(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Away Team
                            </label>
                            <input
                              type="text"
                              value={editAwayTeam}
                              onChange={(e) => setEditAwayTeam(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="flex h-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-[#006B8F] dark:border-white/10 dark:bg-[#0B0F17] dark:text-[#38BDF8]">
                            <span>{editHomeCrest ? 'Change Home Crest' : 'Upload Home Crest'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="sr-only"
                              onChange={(e) => {
                                handleCrestUpload(e.target.files?.[0], (url) =>
                                  setEditHomeCrest(url)
                                );
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <label className="flex h-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-[#006B8F] dark:border-white/10 dark:bg-[#0B0F17] dark:text-[#38BDF8]">
                            <span>{editAwayCrest ? 'Change Away Crest' : 'Upload Away Crest'}</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="sr-only"
                              onChange={(e) => {
                                handleCrestUpload(e.target.files?.[0], (url) =>
                                  setEditAwayCrest(url)
                                );
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>

                        <div
                          className={`grid gap-2 ${m.hasDraw ? 'grid-cols-3' : 'grid-cols-2'}`}
                        >
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Home Odds
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="1.05"
                              value={editOdds1}
                              onChange={(e) => setEditOdds1(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                          {m.hasDraw && (
                            <div>
                              <label className="mb-1 block text-[10px] font-bold text-slate-500">
                                Draw Odds
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="1.05"
                                value={editOddsX}
                                onChange={(e) => setEditOddsX(e.target.value)}
                                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                              />
                            </div>
                          )}
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Away Odds
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="1.05"
                              value={editOdds2}
                              onChange={(e) => setEditOdds2(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Target Home Score (FT)
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="20"
                              value={editTargetHome}
                              onChange={(e) => setEditTargetHome(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10px] font-bold text-slate-500">
                              Target Away Score (FT)
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="20"
                              value={editTargetAway}
                              onChange={(e) => setEditTargetAway(e.target.value)}
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSaveEditMatch(m)}
                          className="h-9 w-full rounded-lg bg-[#00B4D8] text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
                        >
                          Save Changes
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SECTION: TICKET SETTLEMENT & BOOSTED SPECIALS (Admin & Super Admin) */}
      {section === 'settlement' && isAdminOrSuper && (
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          {/* Open & Placed Tickets */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-white/10 dark:bg-[#121824]">
            <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Ticket Settlement ({(adminTickets.length > 0 ? adminTickets : tickets).length})
            </h2>
            {(adminTickets.length > 0 ? adminTickets : tickets).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No placed tickets yet. Place a bet from the sportsbook to settle it here.
              </p>
            ) : (
              <div className="space-y-3">
                {(adminTickets.length > 0 ? adminTickets : tickets).map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-white/10 dark:bg-[#0B0F17]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {t.id} · {t.bookingCode}
                      </span>
                      <span className="font-extrabold uppercase text-[#006B8F] dark:text-[#38BDF8]">
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      Stake: <strong>{formatMoney(t.stake, t.currency)}</strong> · Potential:{' '}
                      <strong>{formatMoney(t.potentialPayout, t.currency)}</strong>
                    </div>
                    {t.status === 'open' && (
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await onSettleTicketOutcome(t.id, 'won');
                            loadConsoleData();
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#00B4D8] px-3 text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Settle Won</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onSettleTicketOutcome(t.id, 'lost');
                            loadConsoleData();
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Settle Lost</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Boosted Specials */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-white/10 dark:bg-[#121824]">
            <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white">
              <Flame className="h-4 w-4 text-[#00B4D8]" />
              <span>Boosted Odds Specials</span>
            </div>

            <form onSubmit={handleCreateBoost} className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Match title (e.g. Arsenal vs Chelsea)"
                  value={boostTitle}
                  onChange={(e) => setBoostTitle(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
                <input
                  type="text"
                  placeholder="League"
                  value={boostLeague}
                  onChange={(e) => setBoostLeague(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Pick (e.g. Arsenal & BTTS)"
                  value={boostSelection}
                  onChange={(e) => setBoostSelection(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  value={boostStdOdds}
                  onChange={(e) => setBoostStdOdds(e.target.value)}
                  placeholder="Std odds"
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-bold text-slate-900 dark:border-white/10 dark:bg-[#0B0F17] dark:text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  value={boostNewOdds}
                  onChange={(e) => setBoostNewOdds(e.target.value)}
                  placeholder="Boosted odds"
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs font-bold text-[#006B8F] dark:border-white/10 dark:bg-[#0B0F17] dark:text-[#38BDF8]"
                />
              </div>

              <button
                type="submit"
                className="h-10 w-full rounded-xl bg-[#00B4D8] text-xs font-extrabold text-[#061826] hover:bg-[#22C7E8] cursor-pointer"
              >
                Publish Boosted Special
              </button>
            </form>

            <div className="divide-y divide-slate-200/80 dark:divide-white/8">
              {boostedSpecials.map((sp) => (
                <div key={sp.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-900 dark:text-white">
                      {sp.title}
                    </div>
                    <div className="truncate text-slate-500 dark:text-slate-400">
                      {sp.selectionLabel} ·{' '}
                      <span className="line-through">{formatOdds(sp.standardOdds)}</span>{' '}
                      <strong className="font-mono-num text-[#006B8F] dark:text-[#38BDF8]">
                        {formatOdds(sp.boostedOdds)}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveBoostedSpecial(sp.id)}
                    aria-label={`Remove ${sp.title}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
