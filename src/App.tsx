import { useEffect, useMemo, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthSignupView } from './components/AuthSignupView';
import { BetSuccessModal } from './components/BetSuccessModal';
import { BetslipPanel } from './components/BetslipPanel';
import { BoostedOddsStrip } from './components/BoostedOddsStrip';
import { DepositView } from './components/DepositView';
import { FootballNewsSection } from './components/FootballNewsSection';
import { Footer } from './components/Footer';
import { GrandPrizeWinners } from './components/GrandPrizeWinners';
import { Header } from './components/Header';
import { HeroSpotlight } from './components/HeroSpotlight';
import { InfoModal, InfoModalMode } from './components/InfoModal';
import { MarketDrawer } from './components/MarketDrawer';
import { BoardFilter, MatchList } from './components/MatchList';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MyBetsView } from './components/MyBetsView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { QuickActionsBar } from './components/QuickActionsBar';
import { SportsSidebar } from './components/SportsSidebar';
import { StaffWithdrawalAlert, StaffWithdrawalNotice } from './components/StaffWithdrawalAlert';
import { StartingNextStrip } from './components/StartingNextStrip';
import { VerifyTicketBox } from './components/VerifyTicketBox';
import { VictoryCupModal, VictoryCupModalData } from './components/VictoryCupModal';
import { VirtualsView } from './components/VirtualsView';
import { WalletModal } from './components/WalletModal';
import {
  AuthUser,
  BetMode,
  BetSelection,
  BetTicket,
  BoostedSpecial,
  CashierSettings,
  CurrencyCode,
  MatchEvent,
  NavTab,
  NewsArticle,
  SportId,
  StoredBookingCode,
  WalletTransaction,
} from './types/betting';
import { apiRequest } from './utils/api';
import { CURRENCY_META, formatMoney } from './utils/format';
import {
  advanceAllMatchClocks,
  applyManualScoreAndMinute,
  finishMatch,
  haltMatchHalfTime,
  isIncomingMatchNewer,
  pauseMatch,
  startMatchLive,
  syncTargetScoresOnMatch,
} from './utils/matchClock';
import { ensureMatchMarkets } from './utils/sportyMarkets';

const STORAGE_KEY = 'nexuspro_state_v1';
const AUTH_TOKEN_STORAGE_KEY = 'nexuspro_auth_token_v1';

interface PersistedState {
  currency: CurrencyCode;
  isDark: boolean;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        currency: parsed.currency ?? 'GHS',
        isDark: typeof parsed.isDark === 'boolean' ? parsed.isDark : false,
      };
    }
  } catch {
    // fallback to clean initial state
  }
  return {
    currency: 'GHS',
    isDark: false,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [isDark, setIsDark] = useState<boolean>(initial.isDark);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [matches, setMatches] = useState<MatchEvent[]>([]);
  const [boostedSpecials, setBoostedSpecials] = useState<BoostedSpecial[]>([]);
  const [footballNews, setFootballNews] = useState<NewsArticle[]>([]);
  const [selectedSport, setSelectedSport] = useState<SportId>('football');
  const [selectedLeague, setSelectedLeague] = useState<string | null>(null);
  const [boardFilter, setBoardFilter] = useState<BoardFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [currency, setCurrency] = useState<CurrencyCode>(initial.currency);
  const [balance, setBalance] = useState<number>(0);
  const [cashierSettings, setCashierSettings] = useState<CashierSettings>({
    minDeposit: 200,
    minWithdrawal: 50,
  });
  const [localClearanceStep, setLocalClearanceStep] = useState<0 | 1 | 2 | 3>(0);
  const [localFirstDepositBonusClaimed, setLocalFirstDepositBonusClaimed] = useState<boolean>(false);
  const [selections, setSelections] = useState<BetSelection[]>([]);
  const [tickets, setTickets] = useState<BetTicket[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [savedBookingCodes, setSavedBookingCodes] = useState<StoredBookingCode[]>([]);

  const [activeMarketMatchId, setActiveMarketMatchId] = useState<string | null>(null);
  const pushedMatchHistoryRef = useRef<boolean>(false);
  const depositIdempotencyKeyRef = useRef<string | null>(null);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [walletInitialTab, setWalletInitialTab] = useState<'deposit' | 'withdraw'>('deposit');
  const [myBetsInitialTab, setMyBetsInitialTab] = useState<'open' | 'history'>('open');
  const [isMobileSlipOpen, setIsMobileSlipOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalMode>(null);
  const [placedBetModal, setPlacedBetModal] = useState<BetTicket | null>(null);
  const [staffWithdrawalNotice, setStaffWithdrawalNotice] = useState<StaffWithdrawalNotice | null>(null);
  const [momoWalletBalance, setMomoWalletBalance] = useState<number>(35827);
  const [victoryCupModal, setVictoryCupModal] = useState<VictoryCupModalData | null>(null);
  const shownCelebrationIdsRef = useRef<Set<string>>(new Set());
  const initialHydratedRef = useRef<boolean>(false);
  const lastMutationAtRef = useRef<number>(0);
  const syncSeqRef = useRef<number>(0);
  const mutationInFlightRef = useRef<number>(0);
  const authRefreshInFlightRef = useRef<boolean>(false);
  const stateRefreshInFlightRef = useRef<boolean>(false);
  const cashierRefreshInFlightRef = useRef<boolean>(false);
  const newsRefreshInFlightRef = useRef<boolean>(false);
  const refreshedFinishedMatchIdsRef = useRef<Set<string>>(new Set());
  const serverClockOffsetRef = useRef<number>(0);
  const getServerNow = () => Date.now() + serverClockOffsetRef.current;

  // ShinobiPay hosted-checkout return: reopen the wallet so DepositView can poll the merchant reference.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment_result') === '1' || params.has('ref')) {
      setWalletInitialTab('deposit');
      setIsWalletOpen(true);
    }
  }, []);

  // In-memory session auth & referral state (never persisted in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [hasSuperAdmin, setHasSuperAdmin] = useState<boolean>(true);
  const [lockedReferralCode, setLockedReferralCode] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'claim'>('login');
  const [walletMode, setWalletMode] = useState<'real' | 'demo'>('real');

  const isStaff =
    currentUser !== null &&
    (currentUser.role === 'super_admin' ||
      currentUser.role === 'admin' ||
      currentUser.role === 'sub_admin');

  const activeBalance =
    isStaff && walletMode === 'demo' && currentUser ? currentUser.demoBalance : balance;

  const effectiveClearanceStep: 0 | 1 | 2 | 3 =
    currentUser?.withdrawalClearanceStep ?? localClearanceStep;

  const firstDepositBonusEligible: boolean = currentUser
    ? !currentUser.firstDepositBonusClaimed
    : !localFirstDepositBonusClaimed && !transactions.some((t) => t.type === 'deposit');

  const matchesRef = useRef<MatchEvent[]>(matches);
  matchesRef.current = matches;
  const authSessionRef = useRef<{
    token: string | null;
    user: AuthUser | null;
    walletMode: 'real' | 'demo';
    isStaff: boolean;
  }>({ token: authToken, user: currentUser, walletMode, isStaff });
  authSessionRef.current = { token: authToken, user: currentUser, walletMode, isStaff };

  // Restore the signed-in session after a page refresh; the server remains the source of truth.
  useEffect(() => {
    let cancelled = false;
    try {
      const savedToken = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
      if (!savedToken) return;
      setAuthToken(savedToken);
      apiRequest<{ user: AuthUser }>('/api/auth/me', { token: savedToken })
        .then(({ user }) => {
          if (cancelled) return;
          setCurrentUser(user);
          setBalance(user.balance);
          setCurrency(user.currency);
          setLocalClearanceStep(user.withdrawalClearanceStep ?? 0);
          setLocalFirstDepositBonusClaimed(Boolean(user.firstDepositBonusClaimed));
          setWalletMode('real');
          setActiveTab(
            user.role === 'super_admin' || user.role === 'admin' || user.role === 'sub_admin'
              ? 'admin'
              : 'home'
          );
          refreshAuthenticatedState(savedToken);
        })
        .catch(() => {
          if (cancelled) return;
          window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
          setAuthToken(null);
        });
    } catch {
      // Private browsing or disabled storage: keep normal sign-in available.
    }
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref')?.trim().toUpperCase() ?? '';
    if (refParam && /^[A-Z0-9_-]{3,24}$/i.test(refParam)) {
      setLockedReferralCode(refParam);
      setAuthMode('signup');
      setActiveTab('signup');
    } else if (window.location.pathname === '/signup') {
      setAuthMode('signup');
      setActiveTab('signup');
    }

    apiRequest<{ hasSuperAdmin: boolean }>('/api/auth/status')
      .then((res) => {
        setHasSuperAdmin(res.hasSuperAdmin);
      })
      .catch(() => {
        // fallback silently if server is unreachable
      });

    apiRequest<{ bookingCodes: StoredBookingCode[] }>('/api/booking-codes')
      .then((res) => {
        if (Array.isArray(res.bookingCodes) && res.bookingCodes.length > 0) {
          setSavedBookingCodes((prev) => {
            const byCode = new Map<string, StoredBookingCode>();
            res.bookingCodes.forEach((b) => byCode.set(b.code.toUpperCase(), b));
            prev.forEach((b) => {
              if (!byCode.has(b.code.toUpperCase())) byCode.set(b.code.toUpperCase(), b);
            });
            return Array.from(byCode.values()).slice(0, 60);
          });
        }
      })
      .catch(() => {
        // ignore offline fallback
      });

    const bookParam = (params.get('book') || params.get('code') || '').trim().toUpperCase();
    if (bookParam && /^[A-Z0-9_-]{3,24}$/i.test(bookParam)) {
      apiRequest<{ bookingCode: StoredBookingCode }>(
        `/api/booking-codes/${encodeURIComponent(bookParam)}`
      )
        .then((res) => {
          if (res.bookingCode?.selections?.length) {
            setSelections(res.bookingCode.selections);
            setActiveTab('home');
          }
        })
        .catch(() => {
          // ignore invalid shared link code
        });
    }

    apiRequest<{ articles: NewsArticle[] }>('/api/football-news')
      .then((res) => {
        if (Array.isArray(res.articles)) {
          setFootballNews(res.articles);
        }
      })
      .catch(() => {
        // ignore transient news fetch error
      });

    apiRequest<{
      matches: MatchEvent[];
      boostedSpecials: BoostedSpecial[];
      serverTime?: number;
    }>('/api/sportsbook/state')
      .then((res) => {
        initialHydratedRef.current = true;
        if (typeof res.serverTime === 'number' && Number.isFinite(res.serverTime)) {
          serverClockOffsetRef.current = res.serverTime - Date.now();
        }
        if (Array.isArray(res.matches)) {
          const nowMs = getServerNow();
          const hydrated = res.matches.map((m) => ensureMatchMarkets(m));
          hydrated.forEach((m) => {
            if (m.status === 'finished' && m.verifiedWin && m.verifyCode) {
              const verifiedMs = m.verifiedAt ? new Date(m.verifiedAt).getTime() : 0;
              if (!verifiedMs || nowMs - verifiedMs > 90_000) {
                shownCelebrationIdsRef.current.add(m.id);
              }
            }
          });
          matchesRef.current = hydrated;
          setMatches(hydrated);
        }
        if (Array.isArray(res.boostedSpecials)) {
          setBoostedSpecials(res.boostedSpecials);
        }
      })
      .catch(() => {
        initialHydratedRef.current = true;
      });

    apiRequest<{ settings: CashierSettings }>('/api/cashier-settings')
      .then((res) => {
        if (res.settings) {
          setCashierSettings(res.settings);
        }
      })
      .catch(() => {
        // use default settings if unreachable
      });
  }, []);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        currency,
        isDark,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [currency, isDark]);

  const refreshAuthenticatedState = async (tokenOverride?: string | null) => {
    const token = tokenOverride ?? authSessionRef.current.token;
    if (!token || authRefreshInFlightRef.current || document.visibilityState === 'hidden') return;
    authRefreshInFlightRef.current = true;
    try {
      const res = await apiRequest<{
        tickets: BetTicket[];
        transactions: WalletTransaction[];
        user?: AuthUser;
      }>('/api/bets', { token });
      if (Array.isArray(res.tickets)) {
        setTickets((prev) =>
          JSON.stringify(prev) === JSON.stringify(res.tickets) ? prev : res.tickets
        );
      }
      if (Array.isArray(res.transactions)) {
        setTransactions((prev) =>
          JSON.stringify(prev) === JSON.stringify(res.transactions) ? prev : res.transactions
        );
      }
      if (res.user) {
        setCurrentUser((prev) =>
          prev && JSON.stringify(prev) === JSON.stringify(res.user) ? prev : res.user!
        );
        setBalance((prev) => (prev === res.user!.balance ? prev : res.user!.balance));
        setLocalClearanceStep(res.user.withdrawalClearanceStep ?? 0);
        setLocalFirstDepositBonusClaimed(Boolean(res.user.firstDepositBonusClaimed));
      }
    } catch {
      // ignore transient background refresh error
    } finally {
      authRefreshInFlightRef.current = false;
    }
  };

  const applyAuthoritativeStateFromServer = (res: {
    matches?: MatchEvent[];
    boostedSpecials?: BoostedSpecial[];
    serverTime?: number;
  }, overwriteAll = false) => {
    if (typeof res.serverTime === 'number' && Number.isFinite(res.serverTime)) {
      serverClockOffsetRef.current = res.serverTime - Date.now();
    }
    const serverNow = getServerNow();

    if (Array.isArray(res.matches)) {
      const localById = new Map(matchesRef.current.map((m) => [m.id, m]));
      const merged = res.matches.map((serverMatch) => {
        const localMatch = localById.get(serverMatch.id);
        const chosen =
          !overwriteAll && localMatch && !isIncomingMatchNewer(serverMatch, localMatch)
            ? localMatch
            : ensureMatchMarkets(serverMatch);
        // Project minute cleanly to synced server clock without mutating server revision/updatedAt
        const { matches: ticked } = advanceAllMatchClocks([chosen], serverNow);
        const projected = ticked[0] ?? chosen;
        return {
          ...projected,
          revision: chosen.revision,
          updatedAt: chosen.updatedAt,
        };
      });

      const prev = matchesRef.current;
      const changed =
        merged.length !== prev.length ||
        merged.some((m, idx) => {
          const p = prev[idx];
          if (!p) return true;
          return (
            m.id !== p.id ||
            m.status !== p.status ||
            m.matchPhase !== p.matchPhase ||
            m.minute !== p.minute ||
            m.homeScore !== p.homeScore ||
            m.awayScore !== p.awayScore ||
            m.isLive !== p.isLive ||
            m.kickoffLabel !== p.kickoffLabel ||
            (m.revision ?? 0) !== (p.revision ?? 0) ||
            (m.updatedAt ?? 0) !== (p.updatedAt ?? 0)
          );
        });

      if (changed || overwriteAll) {
        const lockedIds = new Set(
          merged
            .filter(
              (m) =>
                m.isLive ||
                m.status === 'ht' ||
                m.status === 'paused' ||
                m.status === 'finished'
            )
            .map((m) => m.id)
        );
        if (lockedIds.size > 0) {
          setSelections((selPrev) => {
            const filtered = selPrev.filter((s) => !lockedIds.has(s.matchId));
            return filtered.length === selPrev.length ? selPrev : filtered;
          });
        }
        matchesRef.current = merged;
        setMatches(merged);
      }
    }

    if (Array.isArray(res.boostedSpecials)) {
      setBoostedSpecials((prev) =>
        JSON.stringify(prev) === JSON.stringify(res.boostedSpecials)
          ? prev
          : res.boostedSpecials!
      );
    }
  };

  useEffect(() => {
    const interval = window.setInterval(() => {
      const serverNow = getServerNow();
      const prevMatches = matchesRef.current;
      const { matches: clockUpdated, changed } = advanceAllMatchClocks(prevMatches, serverNow);

      if (changed) {
        // Keep authoritative server revision & updatedAt intact on local clock projection
        const projected = clockUpdated.map((m, idx) => {
          const prev = prevMatches[idx];
          if (!prev) return m;
          return {
            ...m,
            revision: prev.revision,
            updatedAt: prev.updatedAt,
          };
        });
        const lockedIds = new Set(
          projected
            .filter(
              (m) =>
                m.isLive ||
                m.status === 'ht' ||
                m.status === 'paused' ||
                m.status === 'finished'
            )
            .map((m) => m.id)
        );
        const finishedIds = new Set(
          projected.filter((m) => m.status === 'finished').map((m) => m.id)
        );
        if (lockedIds.size > 0) {
          setSelections((selPrev) => {
            const filtered = selPrev.filter((s) => !lockedIds.has(s.matchId));
            return filtered.length === selPrev.length ? selPrev : filtered;
          });
        }
        const newlyFinishedIds = Array.from(finishedIds).filter(
          (id) => !refreshedFinishedMatchIdsRef.current.has(id)
        );
        if (newlyFinishedIds.length > 0) {
          newlyFinishedIds.forEach((id) => refreshedFinishedMatchIdsRef.current.add(id));
          refreshAuthenticatedState();
        }
        matchesRef.current = projected;
        setMatches(projected);
      }
    }, 3000);

    const serverSyncInterval = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;

      if (authSessionRef.current.token) {
        refreshAuthenticatedState(authSessionRef.current.token);
      }

      if (mutationInFlightRef.current > 0 || Date.now() - lastMutationAtRef.current < 2500) return;
      if (!stateRefreshInFlightRef.current) {
        stateRefreshInFlightRef.current = true;
        const reqSeq = syncSeqRef.current;
        apiRequest<{
          matches: MatchEvent[];
          boostedSpecials: BoostedSpecial[];
          serverTime?: number;
        }>('/api/sportsbook/state')
          .then((res) => {
            if (
              reqSeq !== syncSeqRef.current ||
              mutationInFlightRef.current > 0 ||
              Date.now() - lastMutationAtRef.current < 2500
            ) {
              return;
            }
            applyAuthoritativeStateFromServer(res, false);
          })
          .catch(() => {
            // ignore transient sync error
          })
          .finally(() => {
            stateRefreshInFlightRef.current = false;
          });
      }
    }, 15_000);

    const cashierRefreshInterval = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || cashierRefreshInFlightRef.current) return;
      cashierRefreshInFlightRef.current = true;
      apiRequest<{ settings: CashierSettings }>('/api/cashier-settings')
        .then((res) => {
          if (res.settings) {
            setCashierSettings((prev) =>
              prev.minDeposit === res.settings.minDeposit &&
              prev.minWithdrawal === res.settings.minWithdrawal
                ? prev
                : res.settings
            );
          }
        })
        .catch(() => {
          // ignore transient sync error
        })
        .finally(() => {
          cashierRefreshInFlightRef.current = false;
        });
    }, 60_000);

    const newsRefreshInterval = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || newsRefreshInFlightRef.current) return;
      newsRefreshInFlightRef.current = true;
      apiRequest<{ articles: NewsArticle[] }>('/api/football-news')
        .then((res) => {
          if (Array.isArray(res.articles) && res.articles.length > 0) {
            setFootballNews(res.articles);
          }
        })
        .catch(() => {
          // keep current live news articles on transient network issue
        })
        .finally(() => {
          newsRefreshInFlightRef.current = false;
        });
    }, 300_000);

    return () => {
      window.clearInterval(interval);
      window.clearInterval(serverSyncInterval);
      window.clearInterval(cashierRefreshInterval);
      window.clearInterval(newsRefreshInterval);
    };
  }, [currency]);

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    if (nextCurrency === currency) return;
    const fromRate = CURRENCY_META[currency].rateFromGHS;
    const toRate = CURRENCY_META[nextCurrency].rateFromGHS;
    const converted = Number(((balance / fromRate) * toRate).toFixed(2));
    setBalance(converted);
    setCurrency(nextCurrency);
  };

  const handleToggleOutcome = (
    match: MatchEvent,
    marketId: string,
    marketName: string,
    outcomeId: string,
    outcomeLabel: string,
    odds: number
  ) => {
    if (
      match.isLive ||
      match.status === 'ht' ||
      match.status === 'paused' ||
      match.status === 'finished'
    ) {
      return;
    }
    const selId = `${match.id}__${marketId}__${outcomeId}`;
    setSelections((prev) => {
      if (prev.some((s) => s.id === selId)) {
        return prev.filter((s) => s.id !== selId);
      }
      const withoutSameMatch = prev.filter((s) => s.matchId !== match.id);
      const next: BetSelection = {
        id: selId,
        matchId: match.id,
        matchTitle: `${match.homeTeam} vs ${match.awayTeam}`,
        league: match.league,
        marketName,
        outcomeLabel,
        odds,
        isLive: match.isLive,
      };
      return [...withoutSameMatch, next];
    });
  };

  const handleToggleBoosted = (special: BoostedSpecial) => {
    const linkedMatch = matches.find((m) => m.id === special.matchId);
    if (
      linkedMatch &&
      (linkedMatch.isLive ||
        linkedMatch.status === 'ht' ||
        linkedMatch.status === 'paused' ||
        linkedMatch.status === 'finished')
    ) {
      return;
    }
    const selId = `boost__${special.id}`;
    setSelections((prev) => {
      if (prev.some((s) => s.id === selId)) {
        return prev.filter((s) => s.id !== selId);
      }
      const withoutSameMatch = prev.filter((s) => s.matchId !== special.matchId);
      const next: BetSelection = {
        id: selId,
        matchId: special.matchId,
        matchTitle: special.title,
        league: special.league,
        marketName: 'Daily Odds Boost',
        outcomeLabel: special.selectionLabel,
        odds: special.boostedOdds,
        isLive: false,
        isBoosted: true,
      };
      return [...withoutSameMatch, next];
    });
  };

  const handleCreateBookingCode = async (): Promise<string | null> => {
    if (selections.length === 0) return null;
    try {
      const res = await apiRequest<{ bookingCode: StoredBookingCode }>('/api/booking-codes', {
        method: 'POST',
        body: {
          label:
            selections.length === 1
              ? selections[0].matchTitle
              : `${selections.length}-Leg Custom Slip`,
          selections: [...selections],
        },
      });
      if (res.bookingCode) {
        setSavedBookingCodes((prev) => [
          res.bookingCode,
          ...prev.filter((c) => c.code.toUpperCase() !== res.bookingCode.code.toUpperCase()),
        ]);
        return res.bookingCode.code;
      }
      return null;
    } catch {
      return null;
    }
  };

  const handleLoadBookingCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; message: string }> => {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      return { ok: false, message: 'Enter a booking code to load.' };
    }

    try {
      const res = await apiRequest<{ bookingCode: StoredBookingCode }>(
        `/api/booking-codes/${encodeURIComponent(normalized)}`
      );
      if (res.bookingCode && Array.isArray(res.bookingCode.selections)) {
        const loaded = res.bookingCode;
        setSelections(loaded.selections);
        setSavedBookingCodes((prev) => {
          const filtered = prev.filter((c) => c.code.toUpperCase() !== loaded.code.toUpperCase());
          return [loaded, ...filtered];
        });
        setActiveTab('home');
        return {
          ok: true,
          message: `Loaded ${loaded.selections.length} selection(s) from ${loaded.code}.`,
        };
      }
    } catch {
      // booking code missing
    }

    return { ok: false, message: `Booking code "${normalized}" not found.` };
  };

  const handlePlaceBet = async (
    mode: BetMode,
    stake: number
  ): Promise<{ ok: boolean; ticket?: BetTicket; error?: string }> => {
    if (selections.length === 0) return { ok: false, error: 'Add at least one pick.' };
    if (!authToken || !currentUser) {
      return { ok: false, error: 'Please sign in to place a bet.' };
    }

    const minStake = Number((200 * CURRENCY_META[currency].rateFromGHS).toFixed(2));
    if (stake < minStake) {
      return { ok: false, error: `Minimum stake is ${formatMoney(minStake, currency)}.` };
    }

    try {
      const res = await apiRequest<{
        ticket: BetTicket;
        bookingCode: StoredBookingCode;
        transaction: WalletTransaction;
        user: AuthUser;
      }>('/api/bets', {
        method: 'POST',
        token: authToken,
        body: {
          mode,
          stake,
          currency,
          walletMode: isStaff && walletMode === 'demo' ? 'demo' : 'real',
          selections,
        },
      });

      setCurrentUser(res.user);
      setBalance(res.user.balance);
      setTickets((prev) => [res.ticket, ...prev]);
      if (res.bookingCode) {
        setSavedBookingCodes((prev) => [
          res.bookingCode,
          ...prev.filter((c) => c.code.toUpperCase() !== res.bookingCode.code.toUpperCase()),
        ]);
      }
      if (res.transaction) {
        setTransactions((prev) => [res.transaction, ...prev]);
      }
      setSelections([]);
      setIsMobileSlipOpen(false);
      setPlacedBetModal(res.ticket);
      return { ok: true, ticket: res.ticket };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to place bet.',
      };
    }
  };

  const handleCashoutTicket = async (ticketId: string) => {
    if (!authToken || !currentUser) return;
    try {
      const res = await apiRequest<{
        ticket: BetTicket;
        user: AuthUser;
        transaction: WalletTransaction;
      }>(`/api/bets/${encodeURIComponent(ticketId)}/cashout`, {
        method: 'POST',
        token: authToken,
      });
      setCurrentUser(res.user);
      setBalance(res.user.balance);
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? res.ticket : t)));
      if (res.transaction) {
        setTransactions((prev) => [res.transaction, ...prev]);
      }
    } catch {
      refreshAuthenticatedState();
    }
  };

  const handleSettleTicketOutcome = async (ticketId: string, result: 'won' | 'lost') => {
    if (!authToken || !isStaff) return;
    try {
      await apiRequest<{ ticket: BetTicket }>(
        `/api/admin/bets/${encodeURIComponent(ticketId)}/settle`,
        {
          method: 'POST',
          token: authToken,
          body: { result },
        }
      );
      await refreshAuthenticatedState();
    } catch {
      await refreshAuthenticatedState();
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    if (!authToken) return;
    try {
      await apiRequest<{ ok: boolean }>(`/api/bets/${encodeURIComponent(ticketId)}`, {
        method: 'DELETE',
        token: authToken,
      });
      setTickets((prev) => prev.filter((t) => t.id !== ticketId || t.status === 'open'));
    } catch {
      refreshAuthenticatedState();
    }
  };

  const handleClearHistory = async () => {
    if (!authToken) return;
    try {
      const res = await apiRequest<{ tickets: BetTicket[] }>('/api/bets/history', {
        method: 'DELETE',
        token: authToken,
      });
      if (Array.isArray(res.tickets)) {
        setTickets(res.tickets);
      } else {
        setTickets((prev) => prev.filter((t) => t.status === 'open'));
      }
    } catch {
      refreshAuthenticatedState();
    }
  };

  const runSportsbookMutation = async (
    optimisticUpdater: (prev: MatchEvent[], nowMs: number) => MatchEvent[],
    requestFn: (token: string) => Promise<{
      matches: MatchEvent[];
      boostedSpecials: BoostedSpecial[];
      serverTime?: number;
    }>
  ) => {
    const token = authSessionRef.current.token;
    const isStaffActor = authSessionRef.current.isStaff;
    const nowMs = getServerNow();
    syncSeqRef.current += 1;
    const mySeq = syncSeqRef.current;
    lastMutationAtRef.current = Date.now();

    const optimisticNext = optimisticUpdater(matchesRef.current, nowMs);
    matchesRef.current = optimisticNext;
    setMatches(optimisticNext);

    if (!token || !isStaffActor) return;
    mutationInFlightRef.current += 1;
    try {
      const res = await requestFn(token);
      if (mySeq === syncSeqRef.current) {
        applyAuthoritativeStateFromServer(res, true);
      }
    } catch {
      // On error, sync latest server state cleanly
      handleRefreshSportsbook();
    } finally {
      mutationInFlightRef.current = Math.max(0, mutationInFlightRef.current - 1);
      lastMutationAtRef.current = Date.now();
    }
  };

  const handleAddMatch = (match: MatchEvent) => {
    runSportsbookMutation(
      (prev, nowMs) => [{ ...match, updatedAt: nowMs, revision: 1 }, ...prev],
      (token) =>
        apiRequest('/api/sportsbook/matches', {
          method: 'POST',
          token,
          body: { match },
        })
    );
  };

  const handleUpdateMatch = (updatedMatch: MatchEvent) => {
    runSportsbookMutation(
      (prev, nowMs) => {
        const synced = {
          ...syncTargetScoresOnMatch(updatedMatch, nowMs),
          updatedAt: nowMs,
          revision: (updatedMatch.revision ?? 0) + 1,
        };
        return prev.map((m) => (m.id === synced.id ? synced : m));
      },
      (token) =>
        apiRequest(`/api/sportsbook/matches/${encodeURIComponent(updatedMatch.id)}`, {
          method: 'PATCH',
          token,
          body: { match: updatedMatch },
        })
    );
  };

  const handleMatchControl = (
    matchId: string,
    action: 'start_live' | 'ht' | 'home_plus_1' | 'away_plus_1' | 'pause' | 'finish'
  ) => {
    runSportsbookMutation(
      (prev, nowMs) =>
        prev.map((m) => {
          if (m.id !== matchId) return m;
          if (action === 'start_live') return startMatchLive(m, nowMs);
          if (action === 'ht') return haltMatchHalfTime(m, nowMs);
          if (action === 'home_plus_1') {
            return {
              ...syncTargetScoresOnMatch(
                {
                  ...m,
                  homeScore: Math.max(0, (m.homeScore ?? 0) + 1),
                  awayScore: m.awayScore ?? 0,
                },
                nowMs
              ),
              updatedAt: nowMs,
              revision: (m.revision ?? 0) + 1,
            };
          }
          if (action === 'away_plus_1') {
            return {
              ...syncTargetScoresOnMatch(
                {
                  ...m,
                  homeScore: m.homeScore ?? 0,
                  awayScore: Math.max(0, (m.awayScore ?? 0) + 1),
                },
                nowMs
              ),
              updatedAt: nowMs,
              revision: (m.revision ?? 0) + 1,
            };
          }
          if (action === 'pause') return pauseMatch(m, nowMs);
          return finishMatch(m, nowMs);
        }),
      (token) =>
        apiRequest(`/api/sportsbook/matches/${encodeURIComponent(matchId)}/control`, {
          method: 'POST',
          token,
          body: { action },
        })
    );
    if (action === 'finish') {
      setSelections((prev) => prev.filter((s) => s.matchId !== matchId));
    }
  };

  const handleSetMatchScore = (
    matchId: string,
    homeScore: number,
    awayScore: number,
    minute?: string
  ) => {
    runSportsbookMutation(
      (prev, nowMs) =>
        prev.map((m) =>
          m.id === matchId ? applyManualScoreAndMinute(m, homeScore, awayScore, minute, nowMs) : m
        ),
      (token) =>
        apiRequest(`/api/sportsbook/matches/${encodeURIComponent(matchId)}/score`, {
          method: 'POST',
          token,
          body: { homeScore, awayScore, minute },
        })
    );
  };

  const handleRefreshSportsbook = async () => {
    const reqSeq = syncSeqRef.current;
    try {
      const res = await apiRequest<{
        matches: MatchEvent[];
        boostedSpecials: BoostedSpecial[];
        serverTime?: number;
      }>('/api/sportsbook/state');
      if (reqSeq === syncSeqRef.current) {
        applyAuthoritativeStateFromServer(res, true);
      }
    } catch {
      // ignore refresh failures
    }
  };

  const handleUpdateMatchOdds = (matchId: string, outcomeId: string, nextOdds: number) => {
    runSportsbookMutation(
      (prev, nowMs) =>
        prev.map((m) => {
          if (m.id !== matchId) return m;
          return ensureMatchMarkets(
            {
              ...m,
              updatedAt: nowMs,
              revision: (m.revision ?? 0) + 1,
              mainMarket: {
                ...m.mainMarket,
                outcomes: m.mainMarket.outcomes.map((o) =>
                  o.id === outcomeId ? { ...o, previousOdds: o.odds, odds: nextOdds } : o
                ),
              },
            },
            true
          );
        }),
      (token) =>
        apiRequest(`/api/sportsbook/matches/${encodeURIComponent(matchId)}/odds`, {
          method: 'POST',
          token,
          body: { outcomeId, odds: nextOdds },
        })
    );
  };

  const handleToggleMatchLive = (matchId: string) => {
    runSportsbookMutation(
      (prev, nowMs) =>
        prev.map((m) => {
          if (m.id !== matchId) return m;
          if (!m.isLive && m.status !== 'ht' && m.status !== 'paused') {
            return startMatchLive(m, nowMs);
          }
          return {
            ...m,
            isLive: false,
            status: 'open' as const,
            matchPhase: 'pre' as const,
            liveStartedAt: undefined,
            htStartedAt: undefined,
            secondHalfStartedAt: undefined,
            pausedAt: undefined,
            scheduledGoals: undefined,
            minute: undefined,
            homeScore: undefined,
            awayScore: undefined,
            updatedAt: nowMs,
            revision: (m.revision ?? 0) + 1,
            kickoffLabel: 'Today 20:00',
          };
        }),
      (token) =>
        apiRequest(`/api/sportsbook/matches/${encodeURIComponent(matchId)}/control`, {
          method: 'POST',
          token,
          body: { action: 'toggle_live' },
        })
    );
  };

  const handleUpdateMatchScore = (matchId: string, side: 'home' | 'away', delta: number) => {
    if (delta === 1) {
      handleMatchControl(matchId, side === 'home' ? 'home_plus_1' : 'away_plus_1');
      return;
    }
    const existing = matchesRef.current.find((m) => m.id === matchId);
    if (!existing) return;
    const nextHome = Math.max(0, (existing.homeScore ?? 0) + (side === 'home' ? delta : 0));
    const nextAway = Math.max(0, (existing.awayScore ?? 0) + (side === 'away' ? delta : 0));
    handleSetMatchScore(matchId, nextHome, nextAway, existing.minute);
  };

  const handleDeleteMatch = (matchId: string) => {
    runSportsbookMutation(
      (prev) => prev.filter((m) => m.id !== matchId),
      (token) =>
        apiRequest(`/api/sportsbook/matches/${encodeURIComponent(matchId)}`, {
          method: 'DELETE',
          token,
        })
    );
    setSelections((prev) => prev.filter((s) => s.matchId !== matchId));
  };

  const handleAddBoostedSpecial = (special: BoostedSpecial) => {
    const next = [special, ...boostedSpecials];
    setBoostedSpecials(next);
    const token = authSessionRef.current.token;
    if (!token || !authSessionRef.current.isStaff) return;
    apiRequest<{ matches: MatchEvent[]; boostedSpecials: BoostedSpecial[]; serverTime?: number }>(
      '/api/sportsbook/boosted',
      { method: 'POST', token, body: { special } }
    )
      .then((res) => applyAuthoritativeStateFromServer(res, false))
      .catch(() => handleRefreshSportsbook());
  };

  const handleRemoveBoostedSpecial = (id: string) => {
    const next = boostedSpecials.filter((s) => s.id !== id);
    setBoostedSpecials(next);
    const token = authSessionRef.current.token;
    if (!token || !authSessionRef.current.isStaff) return;
    apiRequest<{ matches: MatchEvent[]; boostedSpecials: BoostedSpecial[]; serverTime?: number }>(
      `/api/sportsbook/boosted/${encodeURIComponent(id)}`,
      { method: 'DELETE', token }
    )
      .then((res) => applyAuthoritativeStateFromServer(res, false))
      .catch(() => handleRefreshSportsbook());
  };

  const handleResetSportsbook = () => {
    syncSeqRef.current += 1;
    lastMutationAtRef.current = Date.now();
    matchesRef.current = [];
    setMatches([]);
    setBoostedSpecials([]);
    setSelections([]);
    const token = authSessionRef.current.token;
    if (!token || !authSessionRef.current.isStaff) return;
    apiRequest<{ matches: MatchEvent[]; boostedSpecials: BoostedSpecial[]; serverTime?: number }>(
      '/api/sportsbook/reset',
      { method: 'POST', token }
    )
      .then((res) => applyAuthoritativeStateFromServer(res, true))
      .catch(() => handleRefreshSportsbook());
  };

  const WITHDRAWAL_CLEARANCE_REQUIRED_AMOUNTS: readonly number[] = [200, 100, 500];

  const handleWalletAction = async (
    type: 'deposit' | 'withdraw',
    amount: number,
    methodLabel: string,
    phoneOrRef: string
  ): Promise<{
    ok: boolean; message: string; depositId?: string; status?: string;
    nextAction?: Record<string, unknown>; httpStatus?: number;
    errorCode?: string; retryAfterSeconds?: number;
  }> => {
    if (!authToken || !currentUser) {
      return {
        ok: false,
        message: 'Please sign in to your account to deposit or withdraw.',
      };
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, message: 'Enter a valid positive amount.' };
    }

    if (type === 'deposit' && amount < cashierSettings.minDeposit) {
      return {
        ok: false,
        message: `Minimum deposit is ${formatMoney(cashierSettings.minDeposit, currency)}.`,
      };
    }

    if (type === 'withdraw') {
      if (
        !isStaff &&
        (effectiveClearanceStep === 0 ||
          effectiveClearanceStep === 1 ||
          effectiveClearanceStep === 2)
      ) {
        const nextAmt = WITHDRAWAL_CLEARANCE_REQUIRED_AMOUNTS[effectiveClearanceStep] ?? 200;
        return {
          ok: false,
          message: `Withdrawal locked: complete follow-up deposit Step ${effectiveClearanceStep + 1}/3 (GHS ${nextAmt.toFixed(2)}) first.`,
        };
      }
      if (amount < cashierSettings.minWithdrawal) {
        return {
          ok: false,
          message: `Minimum withdrawal is ${formatMoney(cashierSettings.minWithdrawal, currency)}.`,
        };
      }
      if (amount > activeBalance) {
        return { ok: false, message: 'Withdrawal amount exceeds available balance.' };
      }
    }

    try {
      if (type === 'deposit') {
        const storageKey = `nexuspro_shinobipay_attempt_${currentUser.id}`;
        const fingerprintKey = `${storageKey}_fingerprint`;
        // Reuse a key only when retrying the exact same request. A changed
        // amount, network, currency, or payer number is a new deposit attempt
        // and must receive a fresh idempotency key.
        const requestFingerprint = JSON.stringify({
          amount: Number(amount.toFixed(2)),
          methodLabel: String(methodLabel).trim().toUpperCase(),
          phoneOrRef: String(phoneOrRef).replace(/\D/g, ''),
          currency: String(currency).toUpperCase(),
        });
        let storedFingerprint = '';
        let storedKey = '';
        try {
          storedFingerprint = window.localStorage.getItem(fingerprintKey) || '';
          storedKey = window.localStorage.getItem(storageKey) || '';
        } catch { /* local storage may be disabled */ }
        let depositIdempotencyKey = depositIdempotencyKeyRef.current;
        if (!depositIdempotencyKey || storedFingerprint !== requestFingerprint || !storedKey) {
          depositIdempotencyKey = typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `np-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        } else {
          depositIdempotencyKey = storedKey;
        }
        depositIdempotencyKeyRef.current = depositIdempotencyKey;
        try {
          window.localStorage.setItem(storageKey, depositIdempotencyKey);
          window.localStorage.setItem(fingerprintKey, requestFingerprint);
        } catch { /* best effort */ }

        const res = await apiRequest<{
          deposit: { id: string; providerReference?: string };
          transaction?: WalletTransaction;
          user: AuthUser;
          status: string;
          message?: string;
          checkoutUrl?: string;
          paymentIntentId?: string;
          nextAction?: Record<string, unknown>;
          duplicate?: boolean;
        }>('/api/deposits', {
          method: 'POST',
          token: authToken,
          body: { amount, methodLabel, phoneOrRef, currency, idempotencyKey: depositIdempotencyKey },
        });
        setCurrentUser(res.user);
        setBalance(res.user.balance);
        if (res.transaction) {
          setTransactions((prev) => [
            res.transaction!,
            ...prev.filter((t) => t.id !== res.transaction!.id),
          ]);
        }
        const actionType = String(res.nextAction?.type ?? 'none').toLowerCase();
        const actionUrl = typeof res.nextAction?.url === 'string' ? res.nextAction.url : '';
        // Mobile-money await_prompt stays on NexusPro so the customer sees the
        // pending state, network-specific USSD fallback, and live status checks.
        if (actionType === 'await_prompt') {
          return {
            ok: true,
            message: 'Prompt sent — approve it on your phone.',
            depositId: res.deposit?.id,
            status: res.status,
            nextAction: {
              ...(res.nextAction || {}),
              network: methodLabel,
              phone: phoneOrRef,
            },
          };
        }
        const destination = res.checkoutUrl || actionUrl;
        if (destination) {
          // Keep the idempotency key until the server confirms a terminal result.
          window.location.assign(destination);
          return { ok: true, message: 'Opening the secure ShinobiPay checkout…', depositId: res.deposit?.id, status: res.status, nextAction: res.nextAction };
        }
        if (res.status === 'completed' || res.status === 'failed') {
          depositIdempotencyKeyRef.current = null;
          try { window.localStorage.removeItem(storageKey); window.localStorage.removeItem(`${storageKey}_fingerprint`); } catch { /* best effort */ }
        }
        return {
          ok: true,
          depositId: res.deposit?.id,
          status: res.status,
          nextAction: res.nextAction,
          message: res.message ||
            `Deposit initiated (${res.deposit?.providerReference ?? phoneOrRef}). Awaiting ShinobiPay confirmation.`,
        };
      }

      const res = await apiRequest<{ user: AuthUser; transaction?: WalletTransaction }>(
        '/api/withdrawals',
        {
          method: 'POST',
          token: authToken,
          body: { amount, methodLabel, phoneOrRef },
        }
      );
      setCurrentUser(res.user);
      setBalance(res.user.balance);
      if (res.transaction) {
        setTransactions((prev) => [res.transaction!, ...prev]);
      }

      if (isStaff && currentUser) {
        const nextMomoBal = Number((momoWalletBalance + amount).toFixed(2));
        setMomoWalletBalance(nextMomoBal);
        setStaffWithdrawalNotice({
          id: `wd-${Date.now()}`,
          amount,
          currency,
          phoneOrRef,
          methodLabel,
          momoBalance: nextMomoBal,
          role: currentUser.role,
        });
      }

      return {
        ok: true,
        message: `Withdrew ${formatMoney(amount, currency)} to ${phoneOrRef}.`,
      };
    } catch (err) {
      if (type === 'deposit' && currentUser &&
          !(err instanceof Error && err.message.startsWith('Unable to reach the server'))) {
        depositIdempotencyKeyRef.current = null;
        try { window.localStorage.removeItem(`nexuspro_shinobipay_attempt_${currentUser.id}`); window.localStorage.removeItem(`nexuspro_shinobipay_attempt_${currentUser.id}_fingerprint`); } catch { /* best effort */ }
      }
      const apiError = err as Error & { status?: number; data?: Record<string, unknown> };
      const retrySeconds = Number(apiError.data?.retryAfterSeconds ?? apiError.data?.retry_after_seconds);
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : (type === 'deposit' ? "The payment couldn't be completed. Please try again." : 'Withdrawal failed.'),
        httpStatus: apiError.status,
        errorCode: String(apiError.data?.code ?? ''),
        retryAfterSeconds: Number.isFinite(retrySeconds) && retrySeconds > 0 ? retrySeconds : undefined,
      };
    }
  };

  const handleVerifyDeposit = async (depositId: string): Promise<{
    status: string; message?: string; network?: string; phone?: string;
    expiresAt?: string; promptState?: string; pollAttempts?: number; actionType?: string;
  }> => {
    if (!authToken) return { status: 'pending', message: 'Sign in to check this payment.' };
    const storageKey = currentUser ? `nexuspro_shinobipay_attempt_${currentUser.id}` : '';
    try {
      const result = await apiRequest<{
        verified?: boolean;
        status?: string;
        message?: string;
        user?: AuthUser;
        deposit?: {
          methodLabel?: string;
          phoneOrRef?: string;
          providerNextAction?: Record<string, unknown>;
          providerStatus?: string;
        };
        prompt_state?: string;
        poll_attempts?: number;
        expires_at?: string;
      }>(`/api/deposits/${encodeURIComponent(depositId)}/verify-provider`, {
        method: 'POST',
        token: authToken,
      });
      const status = String(result.status ?? 'pending').toLowerCase();
      if (result.user) {
        setCurrentUser(result.user);
        setBalance(result.user.balance);
      }
      if (status === 'completed' || status === 'failed') {
        depositIdempotencyKeyRef.current = null;
        if (storageKey) {
          try { window.localStorage.removeItem(storageKey); window.localStorage.removeItem(`${storageKey}_fingerprint`); } catch { /* best effort */ }
        }
      }
      const nextAction = result.deposit?.providerNextAction || {};
      return {
        status,
        message: result.message,
        network: result.deposit?.methodLabel,
        phone: result.deposit?.phoneOrRef,
        expiresAt: String(nextAction.expiresAt || result.expires_at || ''),
        promptState: String(result.prompt_state || ''),
        actionType: String(nextAction.type || ''),
        pollAttempts: typeof result.poll_attempts === 'number' ? result.poll_attempts : undefined,
      };
    } catch (error) {
      return {
        status: 'pending',
        message: error instanceof Error ? error.message : 'Payment status is still being checked.',
      };
    }
  };

  const handleWithdrawalClearanceDeposit = async (
    step: 1 | 2 | 3,
    amount: number,
    methodLabel: string,
    phoneOrRef: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!authToken || !currentUser) {
      return {
        ok: false,
        message: 'Please sign in to complete withdrawal verification deposits.',
      };
    }
    if (effectiveClearanceStep !== 0 && effectiveClearanceStep !== 1 && effectiveClearanceStep !== 2) {
      return { ok: true, message: 'All 3 withdrawal clearance deposits are complete.' };
    }
    const expectedStep = effectiveClearanceStep + 1;
    const expectedAmount = WITHDRAWAL_CLEARANCE_REQUIRED_AMOUNTS[effectiveClearanceStep] ?? 200;

    if (step !== expectedStep) {
      return {
        ok: false,
        message: `Pay Step ${expectedStep} (GHS ${expectedAmount.toFixed(2)}) before Step ${step}.`,
      };
    }
    if (Math.abs(amount - expectedAmount) > 0.01) {
      return {
        ok: false,
        message: `Step ${step} requires exact deposit of GHS ${expectedAmount.toFixed(2)}.`,
      };
    }

    try {
      const res = await apiRequest<{
        user: AuthUser;
        transaction?: WalletTransaction;
        message?: string;
      }>('/api/withdrawals/clearance-deposit', {
        method: 'POST',
        token: authToken,
        body: { step, amount, methodLabel, phoneOrRef, currency },
      });
      setCurrentUser(res.user);
      setBalance(res.user.balance);
      setLocalClearanceStep(res.user.withdrawalClearanceStep ?? 0);
      if (res.transaction) {
        setTransactions((prev) => [res.transaction!, ...prev]);
      }
      return {
        ok: true,
        message:
          res.message ||
          `Step ${step}/3 deposit (GHS ${expectedAmount.toFixed(2)}) initiated and pending provider confirmation.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to initiate follow-up deposit.',
      };
    }
  };

  const handleAdjustVirtualBalance = () => {
    // Balance updates are strictly server-controlled
  };

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (m.status === 'finished') return false;
      if (activeTab === 'live' && !m.isLive) return false;
      if (activeTab === 'today' && m.dayBucket !== 'today') return false;
      if (activeTab === 'tomorrow' && m.dayBucket !== 'tomorrow') return false;

      if (activeTab === 'home') {
        if (boardFilter === 'live' && !m.isLive) return false;
        if (boardFilter === 'today' && m.dayBucket !== 'today') return false;
        if (boardFilter === 'tomorrow' && m.dayBucket !== 'tomorrow') return false;
      }

      if (selectedSport !== 'all' && m.sport !== selectedSport) return false;
      if (selectedLeague && m.league !== selectedLeague) return false;
      if (q) {
        const hay = `${m.homeTeam} ${m.awayTeam} ${m.league} ${m.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, activeTab, boardFilter, selectedSport, selectedLeague, searchQuery]);

  const startingNextMatches = useMemo(
    () => matches.filter((m) => m.status !== 'finished' && (m.startingNext || !m.isLive)).slice(0, 4),
    [matches]
  );

  const activeMarketMatch = useMemo(
    () => matches.find((m) => m.id === activeMarketMatchId) ?? null,
    [matches, activeMarketMatchId]
  );

  const liveCount = matches.filter((m) => m.isLive).length;
  const openBetCount = tickets.filter((t) => t.status === 'open').length;

  const showBetRails =
    activeTab === 'home' ||
    activeTab === 'live' ||
    activeTab === 'today' ||
    activeTab === 'tomorrow' ||
    activeTab === 'boosted';

  const getMatchingWonTicketCodesForMatch = (m: MatchEvent): string[] => {
    const home = m.homeScore ?? 0;
    const away = m.awayScore ?? 0;
    const winningLabels = new Set<string>(
      home > away
        ? [m.homeTeam.toLowerCase(), '1', 'home']
        : away > home
          ? [m.awayTeam.toLowerCase(), '2', 'away']
          : ['draw', 'x']
    );
    return tickets
      .filter((t) => {
        if (t.status === 'lost') return false;
        const onThisMatch = t.selections.some((s) => s.matchId === m.id);
        if (!onThisMatch) return false;
        if (t.status === 'won') return true;
        return t.selections.some(
          (s) => s.matchId === m.id && winningLabels.has(s.outcomeLabel.toLowerCase())
        );
      })
      .map((t) => t.bookingCode);
  };

  useEffect(() => {
    if (!initialHydratedRef.current || !showBetRails || victoryCupModal) return;
    const newlyVerified = matches.find(
      (m) =>
        m.status === 'finished' &&
        m.verifiedWin === true &&
        Boolean(m.verifyCode) &&
        !shownCelebrationIdsRef.current.has(m.id)
    );
    if (!newlyVerified) return;

    shownCelebrationIdsRef.current.add(newlyVerified.id);
    setVictoryCupModal({
      match: newlyVerified,
      mode: 'match_finished',
      extraVerifyCodes: getMatchingWonTicketCodesForMatch(newlyVerified),
    });
  }, [matches, showBetRails, victoryCupModal]);

  const handleVerifyTicketCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      return { ok: false, error: 'Enter a verify code to check.' };
    }

    // 1. Check server authoritative verification endpoint
    try {
      const res = await apiRequest<{ verified: boolean; match?: MatchEvent }>(
        `/api/tickets/verify?code=${encodeURIComponent(code)}`
      );
      if (res.verified && res.match) {
        shownCelebrationIdsRef.current.add(res.match.id);
        setVictoryCupModal({
          match: res.match,
          mode: 'ticket_verified',
          enteredCode: code,
          extraVerifyCodes: getMatchingWonTicketCodesForMatch(res.match),
        });
        return { ok: true };
      }
    } catch {
      // fall through to local match / won ticket checks
    }

    // 2. Check local synced matches
    const localVerifiedMatch = matches.find(
      (m) =>
        m.status === 'finished' &&
        m.verifiedWin === true &&
        m.verifyCode?.toUpperCase() === code
    );
    if (localVerifiedMatch) {
      shownCelebrationIdsRef.current.add(localVerifiedMatch.id);
      setVictoryCupModal({
        match: localVerifiedMatch,
        mode: 'ticket_verified',
        enteredCode: code,
        extraVerifyCodes: getMatchingWonTicketCodesForMatch(localVerifiedMatch),
      });
      return { ok: true };
    }

    // 3. Check if user entered a booking code of a winning bet ticket on a verified finished match
    const matchingTicket = tickets.find((t) => t.bookingCode.toUpperCase() === code);
    if (matchingTicket) {
      const ticketMatch = matches.find(
        (m) =>
          m.status === 'finished' &&
          m.verifiedWin === true &&
          matchingTicket.selections.some((s) => s.matchId === m.id) &&
          (matchingTicket.status === 'won' ||
            getMatchingWonTicketCodesForMatch(m).includes(matchingTicket.bookingCode))
      );
      if (ticketMatch) {
        shownCelebrationIdsRef.current.add(ticketMatch.id);
        setVictoryCupModal({
          match: ticketMatch,
          mode: 'ticket_verified',
          enteredCode: code,
          extraVerifyCodes: [matchingTicket.bookingCode],
        });
        return { ok: true };
      }
    }

    return {
      ok: false,
      error: `Verification failed: code "${code}" does not match a winning finished game.`,
    };
  };

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const nextId =
        event.state && typeof event.state.nexusMatchId === 'string'
          ? event.state.nexusMatchId
          : null;
      pushedMatchHistoryRef.current = Boolean(nextId);
      setActiveMarketMatchId(nextId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openMatchMarkets = (matchId: string, switchToHome = false) => {
    if (switchToHome) {
      setActiveTab('home');
    }
    if (activeMarketMatchId !== matchId) {
      try {
        window.history.pushState(
          { ...(window.history.state || {}), nexusMatchId: matchId },
          '',
          window.location.pathname + window.location.search
        );
        pushedMatchHistoryRef.current = true;
      } catch {
        pushedMatchHistoryRef.current = false;
      }
    }
    setActiveMarketMatchId(matchId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeMatchMarkets = () => {
    if (pushedMatchHistoryRef.current && window.history.state?.nexusMatchId) {
      pushedMatchHistoryRef.current = false;
      window.history.back();
      return;
    }
    pushedMatchHistoryRef.current = false;
    setActiveMarketMatchId(null);
  };

  const handleSelectNavTab = (tab: NavTab) => {
    setActiveMarketMatchId(null);
    pushedMatchHistoryRef.current = false;
    setActiveTab(tab);
    if (tab === 'today') setBoardFilter('today');
    else if (tab === 'tomorrow') setBoardFilter('tomorrow');
    else if (tab === 'live') setBoardFilter('live');
    else if (tab === 'home') setBoardFilter('all');
    else if (tab === 'mybets') setMyBetsInitialTab('open');
  };

  const handleAuthSuccess = (user: AuthUser, token: string) => {
    try { window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token); } catch { /* storage may be disabled */ }
    setAuthToken(token);
    setCurrentUser(user);
    setBalance(user.balance);
    setCurrency(user.currency);
    setLocalClearanceStep(user.withdrawalClearanceStep ?? 0);
    setLocalFirstDepositBonusClaimed(Boolean(user.firstDepositBonusClaimed));
    setHasSuperAdmin(true);
    setWalletMode('real');
    refreshAuthenticatedState(token);
    if (lockedReferralCode) {
      window.history.replaceState({}, '', '/');
      setLockedReferralCode(null);
    }
    if (user.role === 'super_admin' || user.role === 'admin' || user.role === 'sub_admin') {
      setActiveTab('admin');
    } else {
      setActiveTab('account');
    }
  };

  const handleRefreshUser = (user: AuthUser, forceRealWallet = false) => {
    setCurrentUser(user);
    setBalance(user.balance);
    if (typeof user.withdrawalClearanceStep === 'number') {
      setLocalClearanceStep(user.withdrawalClearanceStep);
    }
    if (forceRealWallet) {
      setWalletMode('real');
    }
  };

  const handleLogout = () => {
    try { window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY); } catch { /* storage may be disabled */ }
    setAuthToken(null);
    setCurrentUser(null);
    setBalance(0);
    setTickets([]);
    setTransactions([]);
    setLocalClearanceStep(0);
    setLocalFirstDepositBonusClaimed(false);
    setWalletMode('real');
    setActiveTab('account');
  };

  const openAuthView = (mode: 'login' | 'signup' | 'claim' = 'login') => {
    setAuthMode(mode);
    setActiveTab('signup');
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100 flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectNavTab}
        isAuthenticated={Boolean(currentUser)}
        balance={activeBalance}
        currency={currency}
        liveCount={liveCount}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        isSearchOpen={isSearchOpen}
        onToggleSearch={() => setIsSearchOpen((s) => !s)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenWallet={() => {
          setActiveMarketMatchId(null);
          setActiveTab('deposit');
        }}
        onOpenAccount={() => {
          setActiveMarketMatchId(null);
          setActiveTab('account');
        }}
        onOpenLogin={() => {
          setActiveMarketMatchId(null);
          openAuthView('login');
        }}
        onOpenJoin={() => {
          setActiveMarketMatchId(null);
          openAuthView('signup');
        }}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
        <div className="flex items-start gap-6">
          {showBetRails && (
            <SportsSidebar
              matches={matches}
              selectedSport={selectedSport}
              onSelectSport={(s) => {
                setActiveMarketMatchId(null);
                setSelectedSport(s);
                if (activeTab === 'boosted') setActiveTab('home');
              }}
              selectedLeague={selectedLeague}
              onSelectLeague={(l) => {
                setActiveMarketMatchId(null);
                setSelectedLeague(l);
                if (activeTab === 'boosted') setActiveTab('home');
              }}
              onLoadBookingCode={handleLoadBookingCode}
              savedBookingCodes={savedBookingCodes}
            />
          )}

          <div className="min-w-0 flex-1 space-y-6">
            {showBetRails && activeMarketMatch ? (
              <MarketDrawer
                match={activeMarketMatch}
                selections={selections}
                onClose={closeMatchMarkets}
                onToggleOutcome={handleToggleOutcome}
              />
            ) : (
              <>
            {activeTab === 'home' && (
              <>
                <HeroSpotlight onNavigateTab={handleSelectNavTab} />

                <QuickActionsBar
                  recentWins={[]}
                  onOpenLoadCode={() => setInfoModal({ type: 'load_code' })}
                  onOpenCheckBet={() => setActiveTab('mybets')}
                  onOpenDeposit={() => setActiveTab('deposit')}
                  onOpenHowToPlay={() => setInfoModal({ type: 'how_to_play' })}
                />

                <VerifyTicketBox onVerifyCode={handleVerifyTicketCode} />

                <StartingNextStrip
                  matches={startingNextMatches}
                  selections={selections}
                  onToggleOutcome={handleToggleOutcome}
                  onOpenMarkets={(m) => openMatchMarkets(m.id)}
                />

                {boardFilter === 'boosted' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                        Football &amp; Boosted
                      </h2>
                      <button
                        type="button"
                        onClick={() => setBoardFilter('all')}
                        className="text-xs font-bold text-[#006B8F] hover:underline dark:text-[#00B4D8] cursor-pointer"
                      >
                        Back to all events
                      </button>
                    </div>
                    <BoostedOddsStrip
                      specials={boostedSpecials}
                      matches={matches}
                      selections={selections}
                      onToggleBoosted={handleToggleBoosted}
                      expanded
                    />
                  </div>
                ) : (
                  <MatchList
                    matches={filteredMatches}
                    selections={selections}
                    onToggleOutcome={handleToggleOutcome}
                    onOpenMarkets={(m) => openMatchMarkets(m.id)}
                    boardFilter={boardFilter}
                    onBoardFilterChange={(f) => setBoardFilter(f)}
                    selectedSport={selectedSport}
                    onSelectSport={setSelectedSport}
                    currency={currency}
                    onCurrencyChange={handleCurrencyChange}
                    onResetFilters={() => {
                      setSearchQuery('');
                      setBoardFilter('all');
                      setSelectedSport('all');
                      setSelectedLeague(null);
                    }}
                  />
                )}

                <FootballNewsSection
                  articles={footballNews}
                  onSelectArticle={(article) => setInfoModal({ type: 'news', article })}
                />
              </>
            )}

            {(activeTab === 'live' || activeTab === 'today' || activeTab === 'tomorrow') && (
              <MatchList
                matches={filteredMatches}
                selections={selections}
                onToggleOutcome={handleToggleOutcome}
                onOpenMarkets={(m) => openMatchMarkets(m.id)}
                boardFilter={boardFilter}
                onBoardFilterChange={(f) => setBoardFilter(f)}
                selectedSport={selectedSport}
                onSelectSport={setSelectedSport}
                currency={currency}
                onCurrencyChange={handleCurrencyChange}
                onResetFilters={() => {
                  setSearchQuery('');
                  setSelectedSport('all');
                  setSelectedLeague(null);
                }}
                hideFilterStrip
                sectionTitle={
                  activeTab === 'live'
                    ? 'Live In-Play'
                    : activeTab === 'today'
                      ? "Today's Matches"
                      : "Tomorrow's Matches"
                }
              />
            )}

            {activeTab === 'boosted' && (
              <BoostedOddsStrip
                specials={boostedSpecials}
                matches={matches}
                selections={selections}
                onToggleBoosted={handleToggleBoosted}
                expanded
              />
            )}
            </>
            )}

            {activeTab === 'games' && (
              <VirtualsView
                balance={activeBalance}
                currency={currency}
                onAdjustBalance={handleAdjustVirtualBalance}
                onBack={() => setActiveTab('home')}
              />
            )}

            {activeTab === 'mybets' && (
              <MyBetsView
                tickets={tickets}
                matches={matches}
                currency={currency}
                onCashoutTicket={handleCashoutTicket}
                onDeleteTicket={handleDeleteTicket}
                onClearHistory={handleClearHistory}
                onLoadBookingCode={handleLoadBookingCode}
                onOpenMatchMarkets={(m) => openMatchMarkets(m.id, true)}
                initialPrimaryTab={myBetsInitialTab}
              />
            )}

            {activeTab === 'deposit' && (
              <DepositView
                balance={activeBalance}
                currency={currency}
                cashierSettings={cashierSettings}
                onCurrencyChange={handleCurrencyChange}
                onBack={() => setActiveTab('home')}
                onWalletAction={handleWalletAction}
                onVerifyDeposit={handleVerifyDeposit}
                transactions={transactions}
                firstDepositBonusEligible={firstDepositBonusEligible}
                registeredPhone={currentUser?.phone || (currentUser?.contact && !currentUser.contact.includes('@') ? currentUser.contact : '')}
                onOpenAccountModal={() => {
                  setWalletInitialTab('withdraw');
                  setIsWalletOpen(true);
                }}
              />
            )}

            {activeTab === 'account' && (
              <AccountView
                currentUser={currentUser}
                hasSuperAdmin={hasSuperAdmin}
                balance={balance}
                currency={currency}
                onCurrencyChange={handleCurrencyChange}
                tickets={tickets}
                transactions={transactions}
                onOpenAuth={openAuthView}
                onLogout={handleLogout}
                onOpenStaffConsole={() => setActiveTab('admin')}
                onOpenDeposit={() => setActiveTab('deposit')}
                onOpenWithdraw={() => {
                  setWalletInitialTab('withdraw');
                  setIsWalletOpen(true);
                }}
                onOpenBetHistory={() => {
                  setMyBetsInitialTab('history');
                  setActiveTab('mybets');
                }}
                onOpenHowToPlay={() => setInfoModal({ type: 'how_to_play' })}
              />
            )}

            {activeTab === 'admin' && (
              <AdminDashboardView
                currentUser={currentUser}
                authToken={authToken}
                hasSuperAdmin={hasSuperAdmin}
                matches={matches}
                boostedSpecials={boostedSpecials}
                tickets={tickets}
                currency={currency}
                cashierSettings={cashierSettings}
                onUpdateCashierSettings={(next) => setCashierSettings(next)}
                onBack={() => setActiveTab('home')}
                onOpenAuth={openAuthView}
                onRefreshUser={(u) => handleRefreshUser(u, true)}
                onAddMatch={handleAddMatch}
                onUpdateMatch={handleUpdateMatch}
                onMatchControl={handleMatchControl}
                onSetMatchScore={handleSetMatchScore}
                onRefreshSportsbook={handleRefreshSportsbook}
                onUpdateMatchOdds={handleUpdateMatchOdds}
                onToggleMatchLive={handleToggleMatchLive}
                onUpdateMatchScore={handleUpdateMatchScore}
                onDeleteMatch={handleDeleteMatch}
                onSettleTicketOutcome={handleSettleTicketOutcome}
                onAddBoostedSpecial={handleAddBoostedSpecial}
                onRemoveBoostedSpecial={handleRemoveBoostedSpecial}
                onResetSportsbook={handleResetSportsbook}
                onOpenWithdraw={() => {
                  setWalletInitialTab('withdraw');
                  setIsWalletOpen(true);
                }}
              />
            )}

            {activeTab === 'signup' && (
              <AuthSignupView
                initialMode={authMode}
                lockedReferralCode={lockedReferralCode}
                hasSuperAdmin={hasSuperAdmin}
                currency={currency}
                onAuthSuccess={handleAuthSuccess}
                onBack={() => setActiveTab('home')}
              />
            )}
          </div>

          {showBetRails && (
            <aside className="hidden lg:block w-[336px] shrink-0 sticky top-20">
              <BetslipPanel
                selections={selections}
                onRemoveSelection={(id) =>
                  setSelections((prev) => prev.filter((s) => s.id !== id))
                }
                onClearSelections={() => setSelections([])}
                currency={currency}
                balance={activeBalance}
                onPlaceBet={handlePlaceBet}
                onCreateBookingCode={handleCreateBookingCode}
                onLoadBookingCode={handleLoadBookingCode}
                savedBookingCodes={savedBookingCodes}
              />
            </aside>
          )}
        </div>
      </main>

      {showBetRails && <GrandPrizeWinners currency={currency} />}

      <Footer
        onOpenHowToPlay={() => setInfoModal({ type: 'how_to_play' })}
        onOpenLoadCode={() => setInfoModal({ type: 'load_code' })}
        onOpenMyBets={() => setActiveTab('mybets')}
        onOpenDeposit={() => setActiveTab('deposit')}
        onOpenTerms={() => setInfoModal({ type: 'terms' })}
        onOpenPrivacy={() => setInfoModal({ type: 'privacy' })}
      />

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectNavTab}
        selectionCount={selections.length}
        openBetCount={openBetCount}
        onOpenSlip={() => setIsMobileSlipOpen(true)}
        onOpenAccount={() => setActiveTab('account')}
      />

      {isMobileSlipOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/70 lg:hidden">
          <div className="h-[85vh] w-full rounded-t-3xl bg-white p-2 dark:bg-[#121824]">
            <BetslipPanel
              selections={selections}
              onRemoveSelection={(id) =>
                setSelections((prev) => prev.filter((s) => s.id !== id))
              }
              onClearSelections={() => setSelections([])}
              currency={currency}
              balance={activeBalance}
              onPlaceBet={handlePlaceBet}
              onCreateBookingCode={handleCreateBookingCode}
              onLoadBookingCode={handleLoadBookingCode}
              savedBookingCodes={savedBookingCodes}
              onCloseMobile={() => setIsMobileSlipOpen(false)}
            />
          </div>
        </div>
      )}

      <WalletModal
        isOpen={isWalletOpen}
        onClose={() => setIsWalletOpen(false)}
        balance={activeBalance}
        currency={currency}
        cashierSettings={cashierSettings}
        withdrawalClearanceStep={effectiveClearanceStep}
        onCurrencyChange={handleCurrencyChange}
        onWalletAction={handleWalletAction}
        onWithdrawalClearanceDeposit={handleWithdrawalClearanceDeposit}
        transactions={transactions}
        initialTab={walletInitialTab}
        isStaff={isStaff}
        firstDepositBonusEligible={firstDepositBonusEligible}
        registeredPhone={currentUser?.phone || (currentUser?.contact && !currentUser.contact.includes('@') ? currentUser.contact : '')}
      />

      <InfoModal
        modal={infoModal}
        onClose={() => setInfoModal(null)}
        savedBookingCodes={savedBookingCodes}
        onLoadBookingCode={handleLoadBookingCode}
      />

      <VictoryCupModal
        data={victoryCupModal}
        onClose={() => setVictoryCupModal(null)}
      />

      <BetSuccessModal
        ticket={placedBetModal}
        onClose={() => setPlacedBetModal(null)}
        onOpenBets={() => {
          setPlacedBetModal(null);
          setMyBetsInitialTab('open');
          setActiveTab('mybets');
        }}
      />

      <StaffWithdrawalAlert
        notice={staffWithdrawalNotice}
        onClear={() => setStaffWithdrawalNotice(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
