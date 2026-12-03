import React from 'react';
import {
  CATEGORIES,
  Category,
  CATEGORY_META,
  formatRupees,
} from '../types/expense';

export interface CategoryTotalItem {
  category: Category;
  total: number;
  count: number;
  percentage: number;
}

interface CategorySummaryProps {
  items: CategoryTotalItem[];
  monthlyTotal: number;
  loading: boolean;
}

export const CategorySummary: React.FC<CategorySummaryProps> = ({
  items,
  monthlyTotal,
  loading,
}) => {
  return (
    <section
      aria-labelledby="category-summary-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex items-baseline justify-between gap-4 mb-5">
          <h2 id="category-summary-heading" className="text-base font-semibold text-slate-900">
            Category Summary
          </h2>
          <span className="text-xs text-slate-500 whitespace-nowrap">
            {CATEGORIES.length} categories
          </span>
        </div>

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading category totals">
            {CATEGORIES.map((cat) => (
              <div key={cat} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
                  <div className="h-4 w-16 bg-slate-100 rounded animate-pulse" />
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full" />
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const meta = CATEGORY_META[item.category];
              return (
                <div key={item.category} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-xs shrink-0 ${meta.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {item.category}
                      </span>
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {item.count} {item.count === 1 ? 'entry' : 'entries'}
                        {monthlyTotal > 0 ? ` · ${Math.round(item.percentage)}%` : ''}
                      </span>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupees(item.total)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{
                        width: `${monthlyTotal > 0 ? Math.max(item.percentage, item.total > 0 ? 2 : 0) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-slate-600">Total Spent</span>
        <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
          {formatRupees(monthlyTotal)}
        </span>
      </div>
    </section>
  );
};
