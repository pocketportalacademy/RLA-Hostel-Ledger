import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { AdminUsersSection } from './components/AdminUsersSection';
import { CategoryBarChart } from './components/CategoryBarChart';
import { CategorySummary, CategoryTotalItem } from './components/CategorySummary';
import { ExpenseForm } from './components/ExpenseForm';
import { ExpenseList } from './components/ExpenseList';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  ADMIN_EMAIL,
  BLUEPRINT_LIMITS,
  CATEGORIES,
  Category,
  CATEGORY_META,
  Expense,
  formatMonthLabel,
  formatRupees,
  getCurrentMonthKey,
  getDaysInMonth,
  getTodayDateString,
  shiftMonthKey,
} from './types/expense';

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const PREVIEW_ROWS: { category: Category; amount: number; pct: number }[] = [
  { category: 'Hostel', amount: 6500, pct: 55 },
  { category: 'Food', amount: 3420, pct: 29 },
  { category: 'Books', amount: 980, pct: 8 },
  { category: 'Entertainment', amount: 600, pct: 5 },
  { category: 'Others', amount: 350, pct: 3 },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [allExpenses, setAllExpenses] = useState<Expense[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [appUserSynced, setAppUserSynced] = useState(false);
  const [syncedExpenseCount, setSyncedExpenseCount] = useState<number | null>(null);

  const currentMonthKey = getCurrentMonthKey();
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email === ADMIN_EMAIL,
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setAllExpenses([]);
        setDataLoading(false);
        setAppUserSynced(false);
        setSyncedExpenseCount(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !user.email) {
      return;
    }

    const email = user.email.trim().slice(0, BLUEPRINT_LIMITS.emailMaxLength);
    if (!BLUEPRINT_LIMITS.emailPattern.test(email)) {
      return;
    }
    if (
      !BLUEPRINT_LIMITS.userIdPattern.test(user.uid) ||
      user.uid.length > BLUEPRINT_LIMITS.userIdMaxLength
    ) {
      return;
    }

    const rawName = (user.displayName || email.split('@')[0] || 'Student').trim();
    const displayName = rawName.slice(0, BLUEPRINT_LIMITS.displayNameMaxLength) || 'Student';
    const rawPhoto = (user.photoURL || '').trim();
    const photoURL =
      rawPhoto.length <= BLUEPRINT_LIMITS.photoURLMaxLength ? rawPhoto : '';

    const currentUid = user.uid;
    let cancelled = false;
    const userRef = doc(db, 'appUsers', currentUid);

    async function syncAppUser() {
      try {
        const snap = await getDoc(userRef);
        if (cancelled) return;

        if (!snap.exists()) {
          await setDoc(userRef, {
            userId: currentUid,
            displayName,
            email,
            photoURL,
            expenseCount: 0,
            firstSeenAt: serverTimestamp(),
            lastActiveAt: serverTimestamp(),
          });
          if (!cancelled) {
            setSyncedExpenseCount(0);
            setAppUserSynced(true);
          }
        } else {
          const existingCount = Number(snap.data().expenseCount ?? 0);
          await updateDoc(userRef, {
            displayName,
            email,
            photoURL,
            lastActiveAt: serverTimestamp(),
          });
          if (!cancelled) {
            setSyncedExpenseCount(existingCount);
            setAppUserSynced(true);
          }
        }
      } catch (error) {
        if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
          handleFirestoreError(error, OperationType.WRITE, `appUsers/${currentUid}`);
        }
      }
    }

    void syncAppUser();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user || !appUserSynced || dataLoading) {
      return;
    }
    const nextCount = Math.min(allExpenses.length, BLUEPRINT_LIMITS.maxExpenseCount);
    if (syncedExpenseCount === nextCount) {
      return;
    }
    if (!user.emailVerified || !user.email) {
      return;
    }

    const email = user.email.trim().slice(0, BLUEPRINT_LIMITS.emailMaxLength);
    const rawName = (user.displayName || email.split('@')[0] || 'Student').trim();
    const displayName = rawName.slice(0, BLUEPRINT_LIMITS.displayNameMaxLength) || 'Student';
    const rawPhoto = (user.photoURL || '').trim();
    const photoURL =
      rawPhoto.length <= BLUEPRINT_LIMITS.photoURLMaxLength ? rawPhoto : '';

    const userRef = doc(db, 'appUsers', user.uid);
    setSyncedExpenseCount(nextCount);
    void updateDoc(userRef, {
      displayName,
      email,
      photoURL,
      expenseCount: nextCount,
      lastActiveAt: serverTimestamp(),
    }).catch((error) => {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.UPDATE, `appUsers/${user.uid}`);
      }
    });
  }, [authReady, user, appUserSynced, dataLoading, allExpenses.length, syncedExpenseCount]);

  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    setDataLoading(true);
    setDataError(null);

    const expensesQuery = query(
      collection(db, 'expenses'),
      where('userId', '==', user.uid),
    );

    const unsubscribe = onSnapshot(
      expensesQuery,
      (snapshot) => {
        const loaded: Expense[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const createdAtRaw = data.createdAt;
          const createdAtMs =
            createdAtRaw instanceof Timestamp
              ? createdAtRaw.toMillis()
              : Date.now();

          return {
            id: docSnap.id,
            userId: String(data.userId ?? ''),
            date: String(data.date ?? ''),
            monthKey: String(data.monthKey ?? ''),
            category: (CATEGORIES.includes(data.category as Category)
              ? data.category
              : 'Others') as Category,
            amount: Number(data.amount ?? 0),
            createdAtMs,
          };
        });

        setAllExpenses(loaded);
        setDataLoading(false);
      },
      (error) => {
        setDataLoading(false);
        setDataError('Unable to load your expenses right now. Please refresh and try again.');
        handleFirestoreError(error, OperationType.GET, 'expenses');
      },
    );

    return () => unsubscribe();
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError('Google sign-in could not complete. Please allow popups and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      setAuthError('Could not sign out cleanly. Please try again.');
    }
  };

  const monthlyExpenses = useMemo(() => {
    return allExpenses
      .filter((exp) => exp.monthKey === selectedMonthKey)
      .sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return b.createdAtMs - a.createdAtMs;
      });
  }, [allExpenses, selectedMonthKey]);

  const monthlyTotal = useMemo(() => {
    return monthlyExpenses.reduce((sum, exp) => sum + exp.amount, 0);
  }, [monthlyExpenses]);

  const categorySummaryItems: CategoryTotalItem[] = useMemo(() => {
    const totals = new Map<Category, { total: number; count: number }>();
    for (const cat of CATEGORIES) {
      totals.set(cat, { total: 0, count: 0 });
    }
    for (const exp of monthlyExpenses) {
      const entry = totals.get(exp.category);
      if (entry) {
        entry.total += exp.amount;
        entry.count += 1;
      }
    }
    return CATEGORIES.map((cat) => {
      const entry = totals.get(cat) ?? { total: 0, count: 0 };
      const percentage = monthlyTotal > 0 ? (entry.total / monthlyTotal) * 100 : 0;
      return {
        category: cat,
        total: entry.total,
        count: entry.count,
        percentage,
      };
    });
  }, [monthlyExpenses, monthlyTotal]);

  const topCategory = useMemo(() => {
    if (monthlyTotal <= 0) return null;
    return categorySummaryItems.reduce((top, curr) =>
      curr.total > top.total ? curr : top,
    );
  }, [categorySummaryItems, monthlyTotal]);

  const dailyAverage = useMemo(() => {
    if (monthlyTotal <= 0) return 0;
    const today = getTodayDateString();
    const daysElapsed =
      selectedMonthKey === currentMonthKey
        ? Number(today.slice(8, 10))
        : getDaysInMonth(selectedMonthKey);
    return monthlyTotal / Math.max(daysElapsed, 1);
  }, [monthlyTotal, selectedMonthKey, currentMonthKey]);

  const selectedMonthLabel = formatMonthLabel(selectedMonthKey);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Brand wordmark — Concise nav links — 1 Primary Action */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-sm"
          >
            RLA Ledger
          </a>

          {user ? (
            <nav
              aria-label="Page sections"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <a
                href="#overview"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Overview
              </a>
              <a
                href="#add-expense"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Add Expense
              </a>
              <a
                href="#category-chart"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Category Chart
              </a>
              <a
                href="#expense-list"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Daily Log
              </a>
              {isAdmin && (
                <a
                  href="#admin-users"
                  className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  App Users
                </a>
              )}
            </nav>
          ) : (
            <nav
              aria-label="Overview"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <a
                href="#how-it-works"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Categories
              </a>
              <a
                href="#preview"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Ledger Preview
              </a>
            </nav>
          )}

          <div className="flex items-center gap-3 shrink-0">
            {!authReady ? (
              <div className="h-9 w-28 bg-slate-100 rounded-lg animate-pulse" />
            ) : user ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-sm text-slate-600 truncate max-w-44">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
              >
                <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {!authReady ? (
          <div className="space-y-6" aria-busy="true" aria-label="Checking authentication">
            <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          </div>
        ) : !user ? (
          <div className="py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-900 mb-3">
                Ram Lal Anand College · University of Delhi Hostel
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                Monthly hostel expenses, clearly accounted.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                Track every rupee spent across Food, Hostel, Books, Entertainment, and Others on one focused ledger synced to your Google account.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleSignIn}
                  className="inline-flex items-center justify-center gap-2.5 h-11 px-5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                >
                  <GoogleMark />
                  <span>{authBusy ? 'Connecting...' : 'Continue with Google'}</span>
                </button>
              </div>

              {authError && (
                <p role="alert" className="mt-3 text-sm text-red-700 font-medium">
                  {authError}
                </p>
              )}

              <div
                id="how-it-works"
                className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-3 gap-4"
              >
                <div>
                  <p className="text-xs text-slate-500">Currency</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">Indian Rupee (₹)</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Categories</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">5 Hostel Buckets</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Sync</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">Cloud Firestore</p>
                </div>
              </div>
            </div>

            <div
              id="preview"
              className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-baseline justify-between gap-4 pb-5 border-b border-slate-200">
                  <div>
                    <p className="text-xs text-slate-500">Sample Monthly Summary</p>
                    <p className="mt-1 text-lg font-semibold text-slate-900">
                      {selectedMonthLabel}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Monthly Total</p>
                    <p className="mt-1 text-2xl sm:text-3xl font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupees(11850)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 divide-y divide-slate-100">
                  {PREVIEW_ROWS.map((row) => {
                    const meta = CATEGORY_META[row.category];
                    return (
                      <div key={row.category} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-3 mb-1.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-xs shrink-0 ${meta.swatchClass}`}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-medium text-slate-900">
                              {row.category}
                            </span>
                            <span className="text-xs text-slate-500">{row.pct}%</span>
                          </div>
                          <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                            {formatRupees(row.amount)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${meta.barClass}`}
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
                Sign in with Google above to start logging your own daily hostel expenses.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Prominent Overall Monthly Total at the Top */}
            <section
              id="overview"
              aria-labelledby="monthly-overview-heading"
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-blue-900">
                    Ram Lal Anand College · University of Delhi Hostel
                  </p>
                  <h1
                    id="monthly-overview-heading"
                    className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
                  >
                    {selectedMonthLabel} Expenses
                  </h1>

                  <div className="mt-4 inline-flex items-center gap-2">
                    <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, -1))}
                        aria-label="Previous month"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span className="px-3 text-sm font-medium text-slate-800 whitespace-nowrap min-w-36 text-center">
                        {selectedMonthLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, 1))}
                        aria-label="Next month"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {selectedMonthKey !== currentMonthKey && (
                      <button
                        type="button"
                        onClick={() => setSelectedMonthKey(currentMonthKey)}
                        className="h-10 px-3 text-xs font-medium text-blue-900 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                      >
                        Current month
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:text-right border-t lg:border-t-0 pt-5 lg:pt-0 border-slate-100">
                  <p className="text-xs font-medium text-slate-500">Overall Monthly Total</p>
                  <p
                    aria-live="polite"
                    className="mt-1 text-4xl sm:text-5xl font-mono tabular-nums font-semibold tracking-tight text-slate-900"
                  >
                    {dataLoading ? '—' : formatRupees(monthlyTotal)}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                    {monthlyExpenses.length}{' '}
                    {monthlyExpenses.length === 1 ? 'entry' : 'entries'}
                    {' · '}
                    {formatRupees(dailyAverage)}/day avg
                    {topCategory ? ` · Top: ${topCategory.category}` : ''}
                  </p>
                </div>
              </div>
            </section>

            {dataError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-800"
              >
                {dataError}
              </div>
            )}

            {/* 3-Input Add Expense Form */}
            <ExpenseForm
              userId={user.uid}
              selectedMonthKey={selectedMonthKey}
              onExpenseAdded={(monthKey) => setSelectedMonthKey(monthKey)}
            />

            {/* Category Totals Summary + Category Bar Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5">
                <CategorySummary
                  items={categorySummaryItems}
                  monthlyTotal={monthlyTotal}
                  loading={dataLoading}
                />
              </div>
              <div className="lg:col-span-7">
                <CategoryBarChart
                  items={categorySummaryItems}
                  monthlyTotal={monthlyTotal}
                  loading={dataLoading}
                />
              </div>
            </div>

            {/* Simple List of Expenses Grouped by Date */}
            <ExpenseList
              expenses={monthlyExpenses}
              loading={dataLoading}
              monthLabel={selectedMonthLabel}
            />

            {/* Admin Directory: People Using This App */}
            {isAdmin && <AdminUsersSection currentUserId={user.uid} />}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>RLA Hostel Ledger · Ram Lal Anand College, University of Delhi</span>
          <span>All amounts in Indian Rupees (₹)</span>
        </div>
      </footer>
    </div>
  );
}
