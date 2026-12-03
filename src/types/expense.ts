export const CATEGORIES = [
  'Food',
  'Hostel',
  'Books',
  'Entertainment',
  'Others',
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Expense {
  id: string;
  userId: string;
  date: string;
  monthKey: string;
  category: Category;
  amount: number;
  createdAtMs: number;
}

export interface AppUserRecord {
  userId: string;
  displayName: string;
  email: string;
  photoURL: string;
  expenseCount: number;
  firstSeenAtMs: number;
  lastActiveAtMs: number;
}

export const ADMIN_EMAIL = 'sammohanty141@gmail.com';

export const BLUEPRINT_LIMITS = {
  userIdMaxLength: 128,
  userIdPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/,
  monthKeyPattern: /^[0-9]{4}-(0[1-9]|1[0-2])$/,
  minAmount: 0.01,
  maxAmount: 10000000,
  displayNameMaxLength: 120,
  emailMaxLength: 254,
  emailPattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  photoURLMaxLength: 512,
  maxExpenseCount: 1000000,
} as const;

export const CATEGORY_META: Record<
  Category,
  {
    color: string;
    barClass: string;
    swatchClass: string;
    trackClass: string;
    hint: string;
  }
> = {
  Food: {
    color: '#1E40AF',
    barClass: 'bg-blue-800',
    swatchClass: 'bg-blue-800',
    trackClass: 'bg-blue-800/15',
    hint: 'Mess, canteen, tea & snacks',
  },
  Hostel: {
    color: '#0F766E',
    barClass: 'bg-teal-700',
    swatchClass: 'bg-teal-700',
    trackClass: 'bg-teal-700/15',
    hint: 'Rent, laundry, utilities & room supplies',
  },
  Books: {
    color: '#B45309',
    barClass: 'bg-amber-700',
    swatchClass: 'bg-amber-700',
    trackClass: 'bg-amber-700/15',
    hint: 'Textbooks, photocopies & stationery',
  },
  Entertainment: {
    color: '#6D28D9',
    barClass: 'bg-violet-700',
    swatchClass: 'bg-violet-700',
    trackClass: 'bg-violet-700/15',
    hint: 'Movies, outings & campus events',
  },
  Others: {
    color: '#475569',
    barClass: 'bg-slate-600',
    swatchClass: 'bg-slate-600',
    trackClass: 'bg-slate-600/15',
    hint: 'Metro fare, mobile recharge & misc',
  },
};

export function formatRupees(amount: number): string {
  const normalized = Math.abs(amount) < 0.005 ? 0 : Math.round(amount * 100) / 100;
  const hasDecimals = Math.abs(normalized % 1) > 0.001;
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(normalized)}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthKey(): string {
  return getTodayDateString().slice(0, 7);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1 + deltaMonths, 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1, 1);
  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatExpenseDate(dateStr: string): string {
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getDaysInMonth(monthKey: string): number {
  const [yearStr, monthStr] = monthKey.split('-');
  return new Date(Number(yearStr), Number(monthStr), 0).getDate();
}
