import React, {useState} from 'react';
import {Plus, Search} from 'lucide-react';
import {fmt} from '../lib/storage';
import type {DB, ModalState} from '../types/pos';

interface ProductsViewProps {
  db: DB;
  isAdmin: boolean;
  onOpenModal: (modal: ModalState) => void;
  onClearSamples: () => void;
}

export const ProductsView: React.FC<ProductsViewProps> = ({db, isAdmin, onOpenModal, onClearSamples}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'low'>('all');
  const currency = db.settings.currency || '৳';

  const q = query.trim().toLowerCase();
  const list = db.products.filter(
    (p) =>
      (!q || [p.name, p.sku, p.category].join(' ').toLowerCase().includes(q)) &&
      (filter !== 'low' || p.stock <= p.alert),
  );

  const totals = db.products.reduce(
    (a, p) => {
      a.units += p.stock;
      a.cost += p.cost * p.stock;
      a.sale += p.price * p.stock;
      return a;
    },
    {units: 0, cost: 0, sale: 0},
  );
  const hasSamples = db.products.some((p) => p.sample);

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">Products</div>
          <div className="font-mono-num mt-1 text-lg font-bold">{db.products.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">Units in stock</div>
          <div className="font-mono-num mt-1 text-lg font-bold">{totals.units}</div>
        </div>
        {isAdmin && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
            <div className="text-xs text-slate-500 dark:text-[#9090b0]">Total cost price</div>
            <div className="font-mono-num mt-1 text-lg font-bold">
              {currency} {fmt(totals.cost)}
            </div>
          </div>
        )}
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">Total sale price</div>
          <div className="font-mono-num mt-1 text-lg font-bold">
            {currency} {fmt(totals.sale)}
          </div>
        </div>
        {isAdmin && (
          <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-3.5 sm:col-span-1 dark:border-[#28284c] dark:bg-[#14142a]">
            <div className="text-xs text-slate-500 dark:text-[#9090b0]">Expected profit</div>
            <div className="font-mono-num mt-1 text-lg font-bold text-emerald-600 dark:text-[#43d49c]">
              {currency} {fmt(totals.sale - totals.cost)}
            </div>
          </div>
        )}
      </div>

      {hasSamples && isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-[#28284c] dark:bg-[#14142a]">
          <span className="text-slate-600 dark:text-[#9090b0]">
            Sample products are loaded so you can try the app.
          </span>
          <button
            type="button"
            onClick={onClearSamples}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b] dark:hover:bg-[#26264f]"
          >
            Remove samples
          </button>
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <div className="relative grow">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400 dark:text-[#9090b0]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
          />
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onOpenModal({type: 'product'})}
            className="inline-flex h-12 items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 dark:bg-[#8c88ff] dark:text-[#13113a] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        )}
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`min-h-[36px] rounded-lg px-4 text-xs font-semibold transition ${
            filter === 'all'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-[#26264f] dark:text-[#e9e9f6]'
              : 'text-slate-600 dark:text-[#9090b0]'
          }`}
        >
          All products
        </button>
        <button
          type="button"
          onClick={() => setFilter('low')}
          className={`min-h-[36px] rounded-lg px-4 text-xs font-semibold transition ${
            filter === 'low'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-[#26264f] dark:text-[#e9e9f6]'
              : 'text-slate-600 dark:text-[#9090b0]'
          }`}
        >
          Low stock
        </button>
      </div>

      <div className="space-y-2">
        {!list.length ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-[#28284c] dark:text-[#9090b0]">
            {db.products.length ? 'Nothing to show for this filter.' : 'No products yet.'}
          </div>
        ) : (
          list.map((p) => {
            const margin = p.price > 0 ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;
            const out = p.stock <= 0;
            const low = !out && p.stock <= p.alert;
            const meta = [p.sku, p.category, p.sample ? 'Sample' : ''].filter(Boolean).join(' · ') || 'Uncategorized';

            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-[#28284c] dark:bg-[#14142a]"
              >
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => onOpenModal({type: 'product', id: p.id})}
                    className="min-w-0 grow text-left"
                  >
                    <div className="truncate font-semibold">{p.name}</div>
                    <div className="truncate text-xs text-slate-500 dark:text-[#9090b0]">{meta}</div>
                    <div className="font-mono-num mt-1 text-xs font-medium text-indigo-600 dark:text-[#8c88ff]">
                      Cost {fmt(p.cost)} · Sale {fmt(p.price)} · {margin}%
                    </div>
                  </button>
                ) : (
                  <div className="min-w-0 grow">
                    <div className="truncate font-semibold">{p.name}</div>
                    <div className="truncate text-xs text-slate-500 dark:text-[#9090b0]">{meta}</div>
                    <div className="font-mono-num mt-1 text-xs font-medium text-indigo-600 dark:text-[#8c88ff]">
                      Sale {fmt(p.price)}
                    </div>
                  </div>
                )}

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span
                    className={`font-mono-num text-xs font-semibold ${
                      out
                        ? 'text-rose-600 dark:text-[#ff6a70]'
                        : low
                          ? 'text-amber-600 dark:text-[#f6ba4e]'
                          : 'text-emerald-600 dark:text-[#43d49c]'
                    }`}
                  >
                    {p.stock} {p.unit || 'pcs'}
                    {out ? ' · Out' : low ? ' · Low' : ''}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onOpenModal({type: 'stock', id: p.id})}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b] dark:hover:bg-[#26264f]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Stock
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
