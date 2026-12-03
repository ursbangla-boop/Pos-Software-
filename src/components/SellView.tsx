import React, {useState} from 'react';
import {Search, ShoppingCart} from 'lucide-react';
import {calcCart, fmt} from '../lib/storage';
import type {Cart, DB, ModalState} from '../types/pos';
import {CartPanel} from './CartPanel';

interface SellViewProps {
  db: DB;
  cart: Cart;
  isAdmin: boolean;
  onAddToCart: (pid: string, delta: number) => void;
  onRemoveLine: (pid: string) => void;
  onClearCart: () => void;
  onSelectCustomer: (cid: string) => void;
  onSelectTable: (table: string) => void;
  onToggleVat: () => void;
  onOpenModal: (modal: ModalState) => void;
  onOpenCartSheet: () => void;
}

export const SellView: React.FC<SellViewProps> = ({
  db,
  cart,
  isAdmin,
  onAddToCart,
  onRemoveLine,
  onClearCart,
  onSelectCustomer,
  onSelectTable,
  onToggleVat,
  onOpenModal,
  onOpenCartSheet,
}) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const filtered = db.products.filter(
    (p) => !q || [p.name, p.sku, p.category].join(' ').toLowerCase().includes(q),
  );
  const currency = db.settings.currency || '৳';
  const totalItems = cart.items.reduce((s, i) => s + i.qty, 0);
  const c = calcCart(cart, db);

  return (
    <div className="mx-auto grid h-full max-w-7xl grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
      <section className="flex min-h-0 flex-col gap-3">
        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-400 dark:text-[#9090b0]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search product, SKU, category"
            autoComplete="off"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pb-4">
          {!db.products.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-[#28284c] dark:text-[#9090b0]">
              No products yet. {isAdmin ? 'Open Products to add your first item.' : 'Ask an admin to add products.'}
            </div>
          ) : !filtered.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-[#28284c] dark:text-[#9090b0]">
              No product matches “{query}”.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((p) => {
                const inCart = cart.items.find((i) => i.pid === p.id)?.qty || 0;
                const out = p.stock <= 0;
                const low = !out && p.stock <= p.alert;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={out}
                    onClick={() => onAddToCart(p.id, 1)}
                    className="relative flex min-h-[108px] flex-col rounded-2xl border border-slate-200 bg-white p-3 text-left transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#28284c] dark:bg-[#14142a] dark:hover:border-[#3b3b6d]"
                  >
                    {inCart > 0 && (
                      <span className="font-mono-num absolute -right-1.5 -top-1.5 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-xs font-bold text-white dark:bg-[#8c88ff] dark:text-[#13113a]">
                        {inCart}
                      </span>
                    )}
                    <span className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</span>
                    <span className="font-mono-num mt-auto pt-2 text-base font-bold text-indigo-600 dark:text-[#8c88ff]">
                      {currency} {fmt(p.price)}
                    </span>
                    <span
                      className={`mt-0.5 text-xs font-medium ${
                        out
                          ? 'text-rose-600 dark:text-[#ff6a70]'
                          : low
                            ? 'text-amber-600 dark:text-[#f6ba4e]'
                            : 'text-slate-500 dark:text-[#9090b0]'
                      }`}
                    >
                      {out ? 'Out of stock' : `${p.stock} ${p.unit || 'pcs'}${low ? ' · Low' : ''}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {totalItems > 0 && (
          <div className="sticky bottom-0 pt-2 lg:hidden">
            <button
              type="button"
              onClick={onOpenCartSheet}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 text-base font-bold text-white shadow-lg dark:bg-[#8c88ff] dark:text-[#13113a]"
            >
              <ShoppingCart className="h-5 w-5" />
              <span>
                View cart · {totalItems} item{totalItems > 1 ? 's' : ''}
              </span>
              <span className="font-mono-num ml-1">
                {currency} {fmt(c.total)}
              </span>
            </button>
          </div>
        )}
      </section>

      <aside className="hidden min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-[#28284c] dark:bg-[#14142a] lg:flex">
        <CartPanel
          db={db}
          cart={cart}
          onChangeQty={onAddToCart}
          onRemoveLine={onRemoveLine}
          onClearCart={onClearCart}
          onSelectCustomer={onSelectCustomer}
          onSelectTable={onSelectTable}
          onToggleVat={onToggleVat}
          onOpenModal={onOpenModal}
        />
      </aside>
    </div>
  );
};
