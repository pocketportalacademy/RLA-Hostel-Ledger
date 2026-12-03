import React, { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Plus, Check } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  CATEGORIES,
  Category,
  formatRupees,
  getTodayDateString,
} from '../types/expense';

interface ExpenseFormProps {
  userId: string;
  selectedMonthKey: string;
  onExpenseAdded: (monthKey: string) => void;
}

export const ExpenseForm: React.FC<ExpenseFormProps> = ({
  userId,
  selectedMonthKey,
  onExpenseAdded,
}) => {
  const todayStr = getTodayDateString();
  const [date, setDate] = useState<string>(todayStr);
  const [category, setCategory] = useState<Category>('Food');
  const [amountInput, setAmountInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastAddedText, setLastAddedText] = useState<string | null>(null);

  useEffect(() => {
    if (date.slice(0, 7) !== selectedMonthKey) {
      const todayMonth = todayStr.slice(0, 7);
      setDate(selectedMonthKey === todayMonth ? todayStr : `${selectedMonthKey}-01`);
    }
  }, [selectedMonthKey, todayStr]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setLastAddedText(null);

    if (!BLUEPRINT_LIMITS.userIdPattern.test(userId) || userId.length > BLUEPRINT_LIMITS.userIdMaxLength) {
      setFormError('Invalid user session. Please sign in again.');
      return;
    }

    const trimmedDate = date.trim();
    if (!BLUEPRINT_LIMITS.datePattern.test(trimmedDate)) {
      setFormError('Please select a valid date.');
      return;
    }

    if (!CATEGORIES.includes(category)) {
      setFormError('Please choose a valid category.');
      return;
    }

    const parsedAmount = Number(amountInput);
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount < BLUEPRINT_LIMITS.minAmount ||
      parsedAmount > BLUEPRINT_LIMITS.maxAmount
    ) {
      setFormError(`Enter an amount between ${formatRupees(1)} and ${formatRupees(BLUEPRINT_LIMITS.maxAmount)}.`);
      return;
    }

    const roundedAmount = Math.round(parsedAmount * 100) / 100;
    const monthKey = trimmedDate.slice(0, 7);
    if (!BLUEPRINT_LIMITS.monthKeyPattern.test(monthKey)) {
      setFormError('Invalid month derived from date.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'expenses'), {
        userId,
        date: trimmedDate,
        monthKey,
        category,
        amount: roundedAmount,
        createdAt: serverTimestamp(),
      });

      setAmountInput('');
      setLastAddedText(`Added ${formatRupees(roundedAmount)} under ${category}`);
      onExpenseAdded(monthKey);
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.CREATE, 'expenses');
      }
      setFormError('Could not save expense. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="add-expense"
      aria-labelledby="add-expense-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
        <div>
          <h2 id="add-expense-heading" className="text-base font-semibold text-slate-900">
            Add an Expense
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Record a hostel, mess, book, or campus expense in ₹.
          </p>
        </div>

        {lastAddedText && (
          <div
            role="status"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{lastAddedText}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end" noValidate>
        <div className="md:col-span-3">
          <label htmlFor="expense-date" className="block text-sm font-medium text-slate-700 mb-1.5">
            Date
          </label>
          <input
            id="expense-date"
            type="date"
            required
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setFormError(null);
            }}
            className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-mono tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:border-blue-700 transition-colors"
          />
        </div>

        <div className="md:col-span-4">
          <label htmlFor="expense-category" className="block text-sm font-medium text-slate-700 mb-1.5">
            Category
          </label>
          <select
            id="expense-category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as Category);
              setFormError(null);
            }}
            className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:border-blue-700 transition-colors"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="expense-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
            Amount (₹)
          </label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-sm font-medium"
            >
              ₹
            </span>
            <input
              id="expense-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              max={BLUEPRINT_LIMITS.maxAmount}
              placeholder="0"
              required
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setFormError(null);
                setLastAddedText(null);
              }}
              className="w-full h-11 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-mono tabular-nums placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:border-blue-700 transition-colors"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800 active:bg-blue-950 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{submitting ? 'Saving...' : 'Add Expense'}</span>
          </button>
        </div>
      </form>

      {formError && (
        <p role="alert" className="mt-3 text-sm text-red-700 font-medium">
          {formError}
        </p>
      )}
    </section>
  );
};
