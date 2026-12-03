import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Category, CATEGORY_META, formatRupees } from '../types/expense';
import { CategoryTotalItem } from './CategorySummary';

interface CategoryBarChartProps {
  items: CategoryTotalItem[];
  monthlyTotal: number;
  loading: boolean;
}

function computeNiceCeiling(maxVal: number): number {
  if (maxVal <= 0) return 1000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const normalized = maxVal / magnitude;
  let niceMultiplier = 1;
  if (normalized <= 1) niceMultiplier = 1;
  else if (normalized <= 1.5) niceMultiplier = 1.5;
  else if (normalized <= 2) niceMultiplier = 2;
  else if (normalized <= 2.5) niceMultiplier = 2.5;
  else if (normalized <= 4) niceMultiplier = 4;
  else if (normalized <= 5) niceMultiplier = 5;
  else if (normalized <= 8) niceMultiplier = 8;
  else niceMultiplier = 10;

  const rawCeil = niceMultiplier * magnitude;
  return rawCeil < maxVal ? rawCeil * 1.25 : rawCeil;
}

export const CategoryBarChart: React.FC<CategoryBarChartProps> = ({
  items,
  monthlyTotal,
  loading,
}) => {
  const [activeCategory, setActiveCategory] = useState<Category | null>(null);

  const { ceiling, ticks } = useMemo(() => {
    const maxItem = items.reduce((max, item) => Math.max(max, item.total), 0);
    const niceMax = computeNiceCeiling(maxItem);
    const step = niceMax / 4;
    return {
      ceiling: niceMax,
      ticks: [niceMax, step * 3, step * 2, step, 0],
    };
  }, [items]);

  const activeItem = useMemo(
    () => items.find((item) => item.category === activeCategory) ?? null,
    [items, activeCategory],
  );

  return (
    <section
      id="category-chart"
      aria-labelledby="category-chart-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between h-full"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-6">
        <div>
          <h2 id="category-chart-heading" className="text-base font-semibold text-slate-900">
            Spending by Category
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monthly comparison across hostel and campus categories
          </p>
        </div>

        <div className="min-h-5 text-xs font-mono tabular-nums text-slate-600">
          {activeItem ? (
            <span>
              <strong className="font-semibold text-slate-900">{activeItem.category}</strong>
              {' · '}
              {formatRupees(activeItem.total)}
              {monthlyTotal > 0 ? ` (${Math.round(activeItem.percentage)}%)` : ''}
            </span>
          ) : (
            <span className="text-slate-400">Hover or tap a bar for details</span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-64 flex items-end justify-around gap-4 px-8 pt-6 pb-2" aria-busy="true">
          {items.map((item, idx) => (
            <div key={item.category} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
              <div
                className="w-full max-w-14 bg-slate-100 rounded-t-md animate-pulse"
                style={{ height: `${30 + ((idx * 17) % 50)}%` }}
              />
              <div className="h-3 w-12 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : monthlyTotal === 0 ? (
        <div className="h-64 border border-dashed border-slate-200 rounded-lg flex flex-col items-center justify-center text-center px-6">
          <p className="text-sm font-medium text-slate-700">No expenses recorded for this month yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Add an expense above to see your category spending chart in ₹.
          </p>
        </div>
      ) : (
        <div className="relative flex flex-col">
          {/* Chart plot area with Y-axis */}
          <div className="relative h-60 flex">
            {/* Y-axis labels */}
            <div
              className="w-16 sm:w-20 pr-3 flex flex-col justify-between text-right select-none shrink-0"
              aria-hidden="true"
            >
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="text-[11px] leading-none font-mono tabular-nums text-slate-400 -translate-y-1/2 first:translate-y-0 last:translate-y-0"
                >
                  {formatRupees(Math.round(tick))}
                </span>
              ))}
            </div>

            {/* Gridlines + Bars container */}
            <div className="relative flex-1 border-b border-slate-200">
              {/* Horizontal gridlines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none" aria-hidden="true">
                {ticks.map((tick, index) => (
                  <div
                    key={tick}
                    className={`w-full ${
                      index === ticks.length - 1
                        ? 'border-b border-transparent'
                        : 'border-t border-dashed border-slate-200/80'
                    }`}
                  />
                ))}
              </div>

              {/* Bars */}
              <div
                role="img"
                aria-label={`Bar chart of monthly spending by category: ${items
                  .map((i) => `${i.category} ${formatRupees(i.total)}`)
                  .join(', ')}`}
                className="relative z-10 h-full grid grid-cols-5 gap-2 sm:gap-5 px-1 sm:px-4 items-end"
              >
                {items.map((item) => {
                  const meta = CATEGORY_META[item.category];
                  const ratio = ceiling > 0 ? Math.min(item.total / ceiling, 1) : 0;
                  const heightPercent = item.total > 0 ? Math.max(ratio * 100, 3) : 0;
                  const isDimmed = activeCategory !== null && activeCategory !== item.category;

                  return (
                    <button
                      key={item.category}
                      type="button"
                      onMouseEnter={() => setActiveCategory(item.category)}
                      onMouseLeave={() => setActiveCategory(null)}
                      onFocus={() => setActiveCategory(item.category)}
                      onBlur={() => setActiveCategory(null)}
                      aria-label={`${item.category}: ${formatRupees(item.total)}, ${item.count} ${
                        item.count === 1 ? 'entry' : 'entries'
                      }`}
                      className={`group relative h-full flex flex-col justify-end items-center focus:outline-none cursor-pointer transition-opacity duration-150 ${
                        isDimmed ? 'opacity-45' : 'opacity-100'
                      }`}
                    >
                      <div className="w-full h-full flex flex-col justify-end items-center">
                        <span
                          className={`mb-1.5 text-[11px] sm:text-xs font-mono tabular-nums font-medium whitespace-nowrap transition-colors ${
                            item.total > 0 ? 'text-slate-700' : 'text-slate-400'
                          }`}
                        >
                          {formatRupees(item.total)}
                        </span>

                        {item.total > 0 ? (
                          <motion.div
                            key={`${item.category}-${item.total}-${ceiling}`}
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                            className={`w-full max-w-12 sm:max-w-14 rounded-t-md origin-bottom ${meta.barClass} group-focus-visible:ring-2 group-focus-visible:ring-blue-700 group-focus-visible:ring-offset-2`}
                            style={{ height: `${heightPercent}%` }}
                          />
                        ) : (
                          <div className="w-full max-w-12 sm:max-w-14 h-0.5 bg-slate-200 rounded-full" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* X-axis category labels */}
          <div className="flex pt-3">
            <div className="w-16 sm:w-20 pr-3 shrink-0" aria-hidden="true" />
            <div className="flex-1 grid grid-cols-5 gap-2 sm:gap-5 px-1 sm:px-4">
              {items.map((item) => {
                const meta = CATEGORY_META[item.category];
                return (
                  <div key={item.category} className="flex flex-col items-center text-center min-w-0">
                    <div className="inline-flex items-center gap-1.5 max-w-full">
                      <span
                        className={`hidden sm:inline-block w-2 h-2 rounded-xs shrink-0 ${meta.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {item.category}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
