import React, {useState} from 'react';
import {Search} from 'lucide-react';
import {fmt, fmtDate} from '../lib/storage';
import type {DB, ModalState} from '../types/pos';

interface OrdersViewProps {
  db: DB;
  onOpenModal: (modal: ModalState) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({db, onOpenModal}) => {
  const [query, setQuery] = useState('');
  const currency = db.settings.currency || '৳';
  const q = query.trim().toLowerCase();

  const list = db.sales
    .filter((s) => !q || `${s.no} ${s.customerName || ''} ${s.user}`.toLowerCase().includes(q))
    .slice(0, 200);

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-6">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400 dark:text-[#9090b0]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search order no. or customer"
          className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
        />
      </div>

      <div className="space-y-2">
        {!list.length ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-[#28284c] dark:text-[#9090b0]">
            {db.sales.length ? 'No order found.' : 'No orders yet. Completed sales show up here.'}
          </div>
        ) : (
          list.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onOpenModal({type: 'receipt', id: s.id})}
              className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-indigo-300 dark:border-[#28284c] dark:bg-[#14142a] dark:hover:border-[#3b3b6d]"
            >
              <div className="min-w-0 grow">
                <div className="truncate font-semibold">
                  #{s.no} · {s.customerName || 'Walk-in'}
                </div>
                <div className="truncate text-xs text-slate-500 dark:text-[#9090b0]">
                  {fmtDate(s.ts)} · {s.user}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono-num text-sm font-bold">
                  {currency} {fmt(s.total)}
                </div>
                <div
                  className={`font-mono-num text-xs font-semibold ${
                    s.void
                      ? 'text-rose-600 dark:text-[#ff6a70]'
                      : s.due > 0
                        ? 'text-amber-600 dark:text-[#f6ba4e]'
                        : 'text-emerald-600 dark:text-[#43d49c]'
                  }`}
                >
                  {s.void ? 'Void' : s.due > 0 ? `Due ${fmt(s.due)}` : 'Paid'}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
