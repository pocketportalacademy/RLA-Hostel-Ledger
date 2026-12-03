import React, { useMemo, useState } from 'react';
import { deleteDoc, doc } from 'firebase/firestore';
import { Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CATEGORIES,
  Category,
  CATEGORY_META,
  Expense,
  formatExpenseDate,
  formatRupees,
} from '../types/expense';

interface ExpenseListProps {
  expenses: Expense[];
  loading: boolean;
  monthLabel: string;
}

type CategoryFilter = 'All' | Category;

export const ExpenseList: React.FC<ExpenseListProps> = ({
  expenses,
  loading,
  monthLabel,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredExpenses = useMemo(() => {
    if (filter === 'All') return expenses;
    return expenses.filter((exp) => exp.category === filter);
  }, [expenses, filter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, { date: string; total: number; items: Expense[] }>();
    for (const expense of filteredExpenses) {
      const existing = map.get(expense.date);
      if (existing) {
        existing.items.push(expense);
        existing.total += expense.amount;
      } else {
        map.set(expense.date, {
          date: expense.date,
          total: expense.amount,
          items: [expense],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredExpenses]);

  const handleDelete = async (expense: Expense) => {
    setDeleteError(null);
    setDeletingId(expense.id);
    try {
      await deleteDoc(doc(db, 'expenses', expense.id));
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.DELETE, `expenses/${expense.id}`);
      }
      setDeleteError('Could not delete expense. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      id="expense-list"
      aria-labelledby="expense-list-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 id="expense-list-heading" className="text-base font-semibold text-slate-900">
            Expenses by Date
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {filteredExpenses.length}{' '}
            {filteredExpenses.length === 1 ? 'entry' : 'entries'} in {monthLabel}
            {filter !== 'All' ? ` · Filtered by ${filter}` : ''}
          </p>
        </div>

        {/* Interactive segmented filter */}
        <div
          role="group"
          aria-label="Filter expenses by category"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {(['All', ...CATEGORIES] as CategoryFilter[]).map((option) => {
            const isActive = filter === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                aria-pressed={isActive}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      {deleteError && (
        <p role="alert" className="mt-4 text-sm text-red-700 font-medium">
          {deleteError}
        </p>
      )}

      {loading ? (
        <div className="mt-5 space-y-5" aria-busy="true" aria-label="Loading expenses">
          {[0, 1, 2].map((groupIdx) => (
            <div key={groupIdx} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="h-4 w-36 bg-slate-100 rounded animate-pulse" />
                <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
              </div>
              <div className="h-11 w-full bg-slate-50 rounded-lg animate-pulse" />
            </div>
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            {filter === 'All'
              ? `No expenses logged for ${monthLabel}.`
              : `No ${filter} expenses logged for ${monthLabel}.`}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {filter === 'All'
              ? 'Use the form above to record your first hostel or college expense.'
              : 'Select "All" to view expenses across other categories.'}
          </p>
        </div>
      ) : (
        <div className="mt-2 divide-y divide-slate-200">
          {groupedByDate.map((group) => (
            <div key={group.date} className="py-5 first:pt-4 last:pb-1">
              <div className="flex items-baseline justify-between gap-4 mb-2.5">
                <h3 className="text-sm font-semibold text-slate-800">
                  {formatExpenseDate(group.date)}
                </h3>
                <div className="text-xs text-slate-500 flex items-baseline gap-2">
                  <span>Day total</span>
                  <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                    {formatRupees(group.total)}
                  </span>
                </div>
              </div>

              <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg bg-slate-50/50">
                {group.items.map((expense) => {
                  const meta = CATEGORY_META[expense.category];
                  const isDeleting = deletingId === expense.id;
                  return (
                    <li
                      key={expense.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 min-h-11 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-xs shrink-0 ${meta.swatchClass}`}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {expense.category}
                        </span>
                        <span className="hidden sm:inline text-xs text-slate-500 truncate">
                          {meta.hint}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                          {formatRupees(expense.amount)}
                        </span>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(expense)}
                          aria-label={`Delete ${expense.category} expense of ${formatRupees(
                            expense.amount,
                          )} on ${expense.date}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 disabled:opacity-40 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
