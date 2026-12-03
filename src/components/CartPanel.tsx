import React, {useEffect, useState} from 'react';
import {ArrowLeft, Clock, Edit3, Minus, Plus, Tag, Trash2, UserPlus, Utensils} from 'lucide-react';
import {calcCart, fmt, fmtDate} from '../lib/storage';
import type {Cart, DB, ModalState} from '../types/pos';

interface CartPanelProps {
  db: DB;
  cart: Cart;
  sheet?: boolean;
  onCloseSheet?: () => void;
  onChangeQty: (pid: string, delta: number) => void;
  onRemoveLine: (pid: string) => void;
  onClearCart: () => void;
  onSelectCustomer: (customerId: string) => void;
  onSelectTable: (table: string) => void;
  onToggleVat: () => void;
  onOpenModal: (modal: ModalState) => void;
}

export const CartPanel: React.FC<CartPanelProps> = ({
  db,
  cart,
  sheet = false,
  onCloseSheet,
  onChangeQty,
  onRemoveLine,
  onClearCart,
  onSelectCustomer,
  onSelectTable,
  onToggleVat,
  onOpenModal,
}) => {
  const [armedClear, setArmedClear] = useState(false);
  const c = calcCart(cart, db);
  const totalCount = c.lines.reduce((s, l) => s + l.it.qty, 0);
  const tables = db.settings.tables;
  const currency = db.settings.currency || '৳';

  useEffect(() => {
    if (!armedClear) return;
    const timer = setTimeout(() => setArmedClear(false), 3500);
    return () => clearTimeout(timer);
  }, [armedClear]);

  const handleClear = () => {
    if (!cart.items.length && !cart.customerId) return;
    if (!armedClear) {
      setArmedClear(true);
      return;
    }
    setArmedClear(false);
    onClearCart();
  };

  return (
    <div className={`flex h-full min-h-0 flex-col ${sheet ? 'mx-auto w-full max-w-xl px-4 pb-4' : 'px-4 pb-3'}`}>
      <div className="flex h-14 shrink-0 items-center gap-2">
        {sheet && onCloseSheet && (
          <button
            type="button"
            onClick={onCloseSheet}
            aria-label="Back"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-[#9090b0] dark:hover:bg-[#1e1e3b]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <h2 className="grow text-lg font-bold tracking-tight">Cart ({totalCount})</h2>
        <button
          type="button"
          onClick={handleClear}
          className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold transition ${
            armedClear
              ? 'bg-rose-600 text-white'
              : 'text-indigo-600 hover:bg-indigo-50 dark:text-[#8c88ff] dark:hover:bg-[#26264f]'
          }`}
        >
          {armedClear ? 'Tap to clear' : 'Clear'}
        </button>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 pb-3">
        <span className="font-mono-num rounded-lg bg-indigo-600 px-3 py-1 text-base font-bold text-white dark:bg-[#8c88ff] dark:text-[#13113a]">
          #{db.settings.nextOrder}
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#9090b0]">
          <Clock className="h-3.5 w-3.5" />
          {fmtDate(Date.now())}
        </span>
      </div>

      <div className="flex shrink-0 flex-col gap-2.5 border-b border-slate-200 pb-3 dark:border-[#28284c]">
        <div className="flex items-center gap-2">
          <div className="relative grow">
            <UserPlus className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400 dark:text-[#9090b0]" />
            <select
              aria-label="Customer"
              value={cart.customerId}
              onChange={(e) => onSelectCustomer(e.target.value)}
              className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
            >
              <option value="">Select customer (optional)</option>
              {db.customers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                  {x.phone ? ` · ${x.phone}` : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal({type: 'customer', select: true})}
            aria-label="New customer"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-indigo-600 hover:bg-slate-100 dark:border-[#28284c] dark:bg-[#0f0f22] dark:text-[#8c88ff]"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        <div className="relative">
          <Utensils className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400 dark:text-[#9090b0]" />
          <select
            aria-label="Table"
            value={cart.table}
            disabled={!tables.length}
            onChange={(e) => onSelectTable(e.target.value)}
            className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm outline-none focus:border-indigo-500 disabled:opacity-50 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
          >
            {tables.length ? (
              <>
                <option value="">No table</option>
                {tables.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </>
            ) : (
              <option value="">No tables defined</option>
            )}
          </select>
        </div>
      </div>

      <div className="min-h-[80px] flex-1 overflow-y-auto overscroll-contain">
        {c.lines.length ? (
          c.lines.map((l) => (
            <div
              key={l.p.id}
              className="border-b border-slate-200 py-3 dark:border-[#28284c]"
            >
              <div className="flex items-center gap-2">
                <div className="min-w-0 grow">
                  <div className="truncate text-sm font-semibold">{l.p.name}</div>
                  <div className="font-mono-num text-xs text-slate-500 dark:text-[#9090b0]">
                    {fmt(l.p.price)} each
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Less"
                    onClick={() => onChangeQty(l.p.id, -1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#1e1e3b] dark:hover:bg-[#26264f]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-mono-num min-w-[24px] text-center text-sm font-bold">{l.it.qty}</span>
                  <button
                    type="button"
                    aria-label="More"
                    onClick={() => onChangeQty(l.p.id, 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#1e1e3b] dark:hover:bg-[#26264f]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="font-mono-num min-w-[68px] text-right text-sm font-bold">
                  <div>{fmt(l.net)}</div>
                  {l.d > 0 && (
                    <div className="text-[11px] font-normal text-slate-400 line-through dark:text-[#9090b0]">
                      {fmt(l.gross)}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Remove"
                  onClick={() => onRemoveLine(l.p.id)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-50 dark:text-[#ff6a70] dark:hover:bg-[#3c1d26]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => onOpenModal({type: 'disc-item', pid: l.p.id})}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    l.d > 0
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-[#26264f] dark:text-[#8c88ff]'
                      : 'border border-dashed border-slate-300 text-slate-500 hover:border-slate-400 dark:border-[#28284c] dark:text-[#9090b0]'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5" />
                  {l.d > 0
                    ? `Disc −${fmt(l.d)}${l.it.dtype === 'pct' ? ` (${l.it.dval}%)` : ''}`
                    : 'Add discount'}
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-[#28284c] dark:text-[#9090b0]">
            Cart is empty. Tap a product to add it.
          </div>
        )}
      </div>

      <div className="shrink-0 space-y-1.5 border-t border-slate-200 pt-3 text-sm dark:border-[#28284c]">
        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-[#9090b0]">Subtotal</span>
          <span className="font-mono-num font-semibold">
            {currency} {fmt(c.subtotal)}
          </span>
        </div>

        {c.itemDisc > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-[#9090b0]">Item discounts</span>
            <span className="font-mono-num font-semibold text-rose-600 dark:text-[#ff6a70]">
              − {currency} {fmt(c.itemDisc)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-[#9090b0]">
            Discount{cart.disc.type === 'pct' && cart.disc.value ? ` (${cart.disc.value}%)` : ''}
          </span>
          <button
            type="button"
            onClick={() => onOpenModal({type: 'disc-cart'})}
            className="inline-flex items-center gap-1.5 py-1 font-mono-num font-semibold text-rose-600 hover:underline dark:text-[#ff6a70]"
          >
            − {currency} {fmt(c.disc)}
            <Edit3 className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-500 dark:text-[#9090b0]">VAT ({db.settings.vatRate}%)</span>
          <div className="flex items-center gap-2.5">
            <span className="font-mono-num font-semibold">
              {currency} {fmt(c.vat)}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={c.vatOn}
              aria-label="Apply VAT"
              onClick={onToggleVat}
              className={`relative h-7 w-12 rounded-full border transition ${
                c.vatOn
                  ? 'border-transparent bg-indigo-600 dark:bg-[#8c88ff]'
                  : 'border-slate-300 bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                  c.vatOn
                    ? 'left-6 bg-white dark:bg-[#13113a]'
                    : 'left-0.5 bg-slate-500 dark:bg-[#9090b0]'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          {cart.tax ? (
            <>
              <span className="text-slate-500 dark:text-[#9090b0]">
                {cart.tax.name || 'Tax'}
                {cart.tax.type === 'pct' ? ` (${cart.tax.value}%)` : ''}
              </span>
              <button
                type="button"
                onClick={() => onOpenModal({type: 'tax'})}
                className="inline-flex items-center gap-1.5 py-1 font-mono-num font-semibold"
              >
                {currency} {fmt(c.extra)}
                <Edit3 className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenModal({type: 'tax'})}
              className="py-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-[#8c88ff]"
            >
              + Add tax or service charge
            </button>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2.5 text-lg font-bold dark:border-[#28284c]">
          <span>Total</span>
          <span className="font-mono-num text-indigo-600 dark:text-[#8c88ff]">
            {currency} {fmt(c.total)}
          </span>
        </div>
      </div>

      <div className="shrink-0 pt-3">
        <button
          type="button"
          disabled={!c.lines.length}
          onClick={() => onOpenModal({type: 'checkout'})}
          className="h-12 w-full rounded-2xl bg-indigo-600 px-4 text-base font-bold text-white transition hover:bg-indigo-500 disabled:opacity-45 dark:bg-[#8c88ff] dark:text-[#13113a] dark:hover:bg-[#9c99ff]"
        >
          Checkout · {currency} {fmt(c.total)}
        </button>
      </div>
    </div>
  );
};
