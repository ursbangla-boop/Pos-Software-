import React, {useState} from 'react';
import {Plus, Search} from 'lucide-react';
import {fmt} from '../lib/storage';
import type {DB, ModalState} from '../types/pos';

interface CustomersViewProps {
  db: DB;
  onOpenModal: (modal: ModalState) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({db, onOpenModal}) => {
  const [query, setQuery] = useState('');
  const currency = db.settings.currency || '৳';
  const q = query.trim().toLowerCase();
  const list = db.customers.filter(
    (c) => !q || [c.name, c.phone, c.whatsapp].join(' ').toLowerCase().includes(q),
  );
  const totalDue = db.customers.reduce((a, c) => a + (c.due || 0), 0);

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-6">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">Customers</div>
          <div className="font-mono-num mt-1 text-lg font-bold">{db.customers.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">Total due</div>
          <div
            className={`font-mono-num mt-1 text-lg font-bold ${
              totalDue > 0 ? 'text-amber-600 dark:text-[#f6ba4e]' : ''
            }`}
          >
            {currency} {fmt(totalDue)}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="relative grow">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400 dark:text-[#9090b0]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or phone"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
          />
        </div>
        <button
          type="button"
          onClick={() => onOpenModal({type: 'customer'})}
          className="inline-flex h-12 items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 dark:bg-[#8c88ff] dark:text-[#13113a] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </div>

      <div className="space-y-2">
        {!list.length ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-[#28284c] dark:text-[#9090b0]">
            {db.customers.length
              ? 'No customer found.'
              : 'No customers yet. Add one to track due and send invoices.'}
          </div>
        ) : (
          list.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onOpenModal({type: 'custview', id: c.id})}
              className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-indigo-300 dark:border-[#28284c] dark:bg-[#14142a] dark:hover:border-[#3b3b6d]"
            >
              <div className="min-w-0 grow">
                <div className="truncate font-semibold">{c.name}</div>
                <div className="truncate text-xs text-slate-500 dark:text-[#9090b0]">
                  {c.phone || 'No phone'}
                </div>
              </div>
              <span
                className={`font-mono-num shrink-0 text-xs font-semibold ${
                  c.due > 0 ? 'text-amber-600 dark:text-[#f6ba4e]' : 'text-slate-500 dark:text-[#9090b0]'
                }`}
              >
                {c.due > 0 ? `Due ${fmt(c.due)}` : 'Clear'}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
