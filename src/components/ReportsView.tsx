import React, {useState} from 'react';
import {Plus, Trash2} from 'lucide-react';
import {dayKey, fmt, fmtDate, r2} from '../lib/storage';
import type {DB, ModalState, PeriodKey} from '../types/pos';

interface ReportsViewProps {
  db: DB;
  onOpenModal: (modal: ModalState) => void;
  onDeleteExpense: (id: string) => void;
}

const PERIODS: Array<[PeriodKey, string]> = [
  ['today', 'Today'],
  ['7d', '7 days'],
  ['30d', '30 days'],
  ['month', 'This month'],
  ['all', 'All time'],
];

function periodRange(p: PeriodKey): [number, number] {
  const now = new Date();
  const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 864e5;
  if (p === 'today') return [sod, Infinity];
  if (p === '7d') return [sod - 6 * day, Infinity];
  if (p === '30d') return [sod - 29 * day, Infinity];
  if (p === 'month') return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), Infinity];
  return [0, Infinity];
}

export const ReportsView: React.FC<ReportsViewProps> = ({db, onOpenModal, onDeleteExpense}) => {
  const [period, setPeriod] = useState<PeriodKey>('7d');
  const [armedExp, setArmedExp] = useState<string | null>(null);
  const currency = db.settings.currency || '৳';

  const [a, b] = periodRange(period);
  const sales = db.sales.filter((s) => !s.void && s.ts >= a && s.ts <= b);
  const exps = db.expenses.filter((e) => e.ts >= a && e.ts <= b);

  let rev = 0;
  let cogs = 0;
  let disc = 0;
  let tax = 0;
  for (const s of sales) {
    rev += s.subtotal - s.itemDisc - s.disc;
    cogs += s.cost;
    disc += s.itemDisc + s.disc;
    tax += s.vat + s.extra;
  }
  rev = r2(rev);
  cogs = r2(cogs);
  const gross = r2(rev - cogs);
  const expTotal = r2(exps.reduce((x, e) => x + e.amount, 0));
  const net = r2(gross - expTotal);
  const totalDue = db.customers.reduce((x, c) => x + (c.due || 0), 0);

  // Daily net chart
  const nd = period === 'today' ? 1 : period === '7d' ? 7 : period === 'month' ? new Date().getDate() : 30;
  const now = new Date();
  const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const map: Record<string, number> = {};
  const keys: string[] = [];
  for (let i = nd - 1; i >= 0; i--) {
    const k = dayKey(sod - i * 864e5);
    keys.push(k);
    map[k] = 0;
  }
  for (const s of db.sales) {
    if (!s.void) {
      const k = dayKey(s.ts);
      if (k in map) map[k] += s.subtotal - s.itemDisc - s.disc - s.cost;
    }
  }
  for (const e of db.expenses) {
    const k = dayKey(e.ts);
    if (k in map) map[k] -= e.amount;
  }
  const vals = keys.map((k) => r2(map[k]));
  const mx = Math.max(...vals, 0);
  const mn = Math.min(...vals, 0);
  const rng = mx - mn || 1;
  const H = 100;
  const bw = 300 / nd;
  const zy = H - ((0 - mn) / rng) * H;

  // Top products
  const tp: Record<string, {name: string; qty: number; profit: number}> = {};
  for (const s of sales) {
    const after = s.subtotal - s.itemDisc;
    for (const it of s.items) {
      const netLine = it.qty * it.price - it.disc;
      const share = after > 0 ? (s.disc * netLine) / after : 0;
      const pr = netLine - share - it.cost * it.qty;
      if (!tp[it.name]) tp[it.name] = {name: it.name, qty: 0, profit: 0};
      tp[it.name].qty += it.qty;
      tp[it.name].profit += pr;
    }
  }
  const top = Object.values(tp)
    .sort((x, y) => y.profit - x.profit)
    .slice(0, 5);

  const handleDelExp = (id: string) => {
    if (armedExp !== id) {
      setArmedExp(id);
      setTimeout(() => setArmedExp((cur) => (cur === id ? null : cur)), 3500);
      return;
    }
    setArmedExp(null);
    onDeleteExpense(id);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-6">
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5 dark:border-[#28284c] dark:bg-[#0f0f22]">
        {PERIODS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPeriod(id)}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition ${
              period === id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-[#26264f] dark:text-[#e9e9f6]'
                : 'text-slate-600 dark:text-[#9090b0]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        className={`rounded-2xl p-5 ${
          net < 0
            ? 'bg-rose-50 text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]'
            : 'bg-emerald-50 text-emerald-800 dark:bg-[#11362c] dark:text-[#43d49c]'
        }`}
      >
        <div className="text-xs font-semibold">{net < 0 ? 'Net loss' : 'Net profit'}</div>
        <div className="font-mono-num mt-1 text-3xl font-bold">
          {net < 0 ? '− ' : ''}
          {currency} {fmt(Math.abs(net))}
        </div>
        <div className="mt-1 text-xs opacity-85">
          {sales.length} order{sales.length === 1 ? '' : 's'} in this period
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
        <h3 className="mb-3 text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Profit &amp; loss</h3>
        <div className="divide-y divide-slate-100 text-sm font-mono-num dark:divide-[#28284c]">
          <div className="flex justify-between py-2.5">
            <span>Sales (after discounts)</span>
            <span>
              {currency} {fmt(rev)}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-slate-500 dark:text-[#9090b0]">Cost of goods sold</span>
            <span className="text-rose-600 dark:text-[#ff6a70]">
              − {currency} {fmt(cogs)}
            </span>
          </div>
          <div className="flex justify-between py-2.5 font-bold">
            <span>Gross profit</span>
            <span>
              {currency} {fmt(gross)}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-slate-500 dark:text-[#9090b0]">Expenses</span>
            <span className="text-rose-600 dark:text-[#ff6a70]">
              − {currency} {fmt(expTotal)}
            </span>
          </div>
          <div className="flex justify-between py-2.5 font-bold">
            <span>{net < 0 ? 'Net loss' : 'Net profit'}</span>
            <span className={net < 0 ? 'text-rose-600 dark:text-[#ff6a70]' : 'text-emerald-600 dark:text-[#43d49c]'}>
              {net < 0 ? '− ' : ''}
              {currency} {fmt(Math.abs(net))}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">Discounts given</div>
          <div className="font-mono-num mt-1 text-lg font-bold">
            {currency} {fmt(disc)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">VAT / tax collected</div>
          <div className="font-mono-num mt-1 text-lg font-bold">
            {currency} {fmt(tax)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="text-xs text-slate-500 dark:text-[#9090b0]">Customer due</div>
          <div className="font-mono-num mt-1 text-lg font-bold">
            {currency} {fmt(totalDue)}
          </div>
        </div>
      </div>

      {nd > 1 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
          <h3 className="mb-3 text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Daily net profit</h3>
          <svg
            className="h-32 w-full rounded-xl bg-slate-50 dark:bg-[#0f0f22]"
            viewBox="0 -5 300 110"
            preserveAspectRatio="none"
            role="img"
            aria-label="Daily net profit"
          >
            {mn < 0 && (
              <line x1="0" x2="300" y1={zy} y2={zy} stroke="currentColor" className="text-slate-300 dark:text-[#28284c]" strokeWidth="1" />
            )}
            {vals.map((v, j) => {
              const y = H - ((v - mn) / rng) * H;
              const top = Math.min(y, zy);
              const h = Math.max(1.5, Math.abs(y - zy));
              return (
                <rect
                  key={keys[j]}
                  x={j * bw + bw * 0.15}
                  y={top}
                  width={bw * 0.7}
                  height={h}
                  rx="1.5"
                  fill={v < 0 ? '#ef4444' : '#10b981'}
                />
              );
            })}
          </svg>
          <div className="font-mono-num mt-2 flex justify-between text-xs text-slate-500 dark:text-[#9090b0]">
            <span>{keys[0].slice(5)}</span>
            <span>
              Best {fmt(mx)}
              {mn < 0 ? ` · Worst ${fmt(mn)}` : ''}
            </span>
            <span>{keys[keys.length - 1].slice(5)}</span>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
        <h3 className="mb-3 text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Top products by profit</h3>
        {top.length ? (
          <div className="divide-y divide-slate-100 text-sm font-mono-num dark:divide-[#28284c]">
            {top.map((t) => (
              <div key={t.name} className="flex justify-between py-2.5">
                <span>
                  {t.name} <span className="text-slate-500 dark:text-[#9090b0]">×{t.qty}</span>
                </span>
                <span className={t.profit < 0 ? 'text-rose-600 dark:text-[#ff6a70]' : 'text-emerald-600 dark:text-[#43d49c]'}>
                  {fmt(t.profit)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-slate-500 dark:text-[#9090b0]">No sales in this period.</div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Expenses</h3>
          <button
            type="button"
            onClick={() => onOpenModal({type: 'expense'})}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b] dark:hover:bg-[#26264f]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
        {exps.length ? (
          <div className="divide-y divide-slate-100 text-sm dark:divide-[#28284c]">
            {exps.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-medium">{e.title}</div>
                  <div className="text-xs text-slate-500 dark:text-[#9090b0]">{fmtDate(e.ts)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num font-semibold">
                    {currency} {fmt(e.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelExp(e.id)}
                    aria-label="Delete expense"
                    className={`flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2 text-xs font-semibold ${
                      armedExp === e.id
                        ? 'bg-rose-600 text-white'
                        : 'text-rose-600 hover:bg-rose-50 dark:text-[#ff6a70] dark:hover:bg-[#3c1d26]'
                    }`}
                  >
                    {armedExp === e.id ? 'Tap to confirm' : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-slate-500 dark:text-[#9090b0]">
            No expenses in this period. Add rent, salary, or electricity to see true profit.
          </div>
        )}
      </div>
    </div>
  );
};
