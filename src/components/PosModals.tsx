import React, {useEffect, useState} from 'react';
import {Bluetooth, Check, Copy, Edit3, MessageCircle, Printer, Trash2, X} from 'lucide-react';
import {
  copyText,
  msgrHref,
  paperCols,
  printSale,
  rawbtHref,
  receiptPreviewRows,
  shareText,
  waHref,
} from '../lib/receipt';
import {calcCart, fmt, fmtDate, hashPw, num, r2, uid} from '../lib/storage';
import type {Cart, DB, DiscountType, ModalState, Sale, User, UserRole} from '../types/pos';
import {ApkExportPanel} from './ApkExportPanel';

interface PosModalsProps {
  modal: ModalState;
  db: DB;
  cart: Cart;
  user: User | null;
  isAdmin: boolean;
  onClose: () => void;
  onUpdateCart: (updater: (prev: Cart) => Cart) => void;
  onUpdateDb: (updater: (prev: DB) => DB) => void;
  onConfirmSale: (recv: number, method: string) => void;
  onVoidSale: (saleId: string) => void;
  onRestoreBackup: (data: DB) => void;
  onUpdateCurrentUser: (u: User) => void;
  onOpenModal: (modal: ModalState) => void;
  onToast: (msg: string) => void;
}

const Shell: React.FC<{title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode}> = ({
  title,
  onClose,
  children,
  footer,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] md:items-center"
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-3xl border border-slate-200 bg-white dark:border-[#28284c] dark:bg-[#14142a] md:rounded-3xl"
    >
      <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-4">
        <h3 className="truncate text-base font-bold">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-[#9090b0] dark:hover:bg-[#1e1e3b]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-3">{children}</div>
      {footer && (
        <div className="flex items-center gap-2.5 border-t border-slate-200 px-5 py-3.5 dark:border-[#28284c]">
          {footer}
        </div>
      )}
    </div>
  </div>
);

export const PosModals: React.FC<PosModalsProps> = ({
  modal,
  db,
  cart,
  user,
  isAdmin,
  onClose,
  onUpdateCart,
  onUpdateDb,
  onConfirmSale,
  onVoidSale,
  onRestoreBackup,
  onUpdateCurrentUser,
  onOpenModal,
  onToast,
}) => {
  if (!modal) return null;

  const currency = db.settings.currency || '৳';

  if (modal.type === 'apk-export') {
    return (
      <Shell
        title="Android App & APK Download"
        onClose={onClose}
        footer={
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-xl bg-slate-100 font-semibold hover:bg-slate-200 dark:bg-[#1e1e3b] dark:hover:bg-[#26264f]"
          >
            Done
          </button>
        }
      >
        <ApkExportPanel shopName={db.settings.shop} onToast={onToast} />
      </Shell>
    );
  }

  if (modal.type === 'disc-item' || modal.type === 'disc-cart') {
    return (
      <DiscModal
        key={modal.type + (modal.type === 'disc-item' ? modal.pid : '')}
        modal={modal}
        db={db}
        cart={cart}
        currency={currency}
        onClose={onClose}
        onUpdateCart={onUpdateCart}
      />
    );
  }

  if (modal.type === 'tax') {
    return (
      <TaxModal
        cart={cart}
        currency={currency}
        onClose={onClose}
        onUpdateCart={onUpdateCart}
      />
    );
  }

  if (modal.type === 'checkout') {
    return (
      <CheckoutModal
        db={db}
        cart={cart}
        currency={currency}
        onClose={onClose}
        onConfirmSale={onConfirmSale}
      />
    );
  }

  if (modal.type === 'receipt') {
    const sale = db.sales.find((s) => s.id === modal.id);
    if (!sale) return null;
    return (
      <ReceiptModal
        sale={sale}
        fresh={!!modal.fresh}
        db={db}
        isAdmin={isAdmin}
        onClose={onClose}
        onUpdateDb={onUpdateDb}
        onVoidSale={onVoidSale}
        onToast={onToast}
      />
    );
  }

  if (modal.type === 'product') {
    return (
      <ProductModal
        key={modal.id || 'new-prod'}
        id={modal.id}
        db={db}
        currency={currency}
        onClose={onClose}
        onUpdateDb={onUpdateDb}
        onUpdateCart={onUpdateCart}
        onToast={onToast}
      />
    );
  }

  if (modal.type === 'stock') {
    return (
      <StockModal
        id={modal.id}
        db={db}
        onClose={onClose}
        onUpdateDb={onUpdateDb}
        onToast={onToast}
      />
    );
  }

  if (modal.type === 'customer') {
    return (
      <CustomerModal
        key={modal.id || 'new-cust'}
        id={modal.id}
        selectOnCreate={!!modal.select}
        db={db}
        onClose={onClose}
        onUpdateDb={onUpdateDb}
        onUpdateCart={onUpdateCart}
        onToast={onToast}
      />
    );
  }

  if (modal.type === 'custview') {
    return (
      <CustViewModal
        id={modal.id}
        db={db}
        user={user}
        currency={currency}
        onClose={onClose}
        onUpdateDb={onUpdateDb}
        onOpenModal={onOpenModal}
        onToast={onToast}
      />
    );
  }

  if (modal.type === 'expense') {
    return <ExpenseModal onClose={onClose} onUpdateDb={onUpdateDb} onToast={onToast} />;
  }

  if (modal.type === 'user') {
    return (
      <UserModal
        key={modal.id || 'new-user'}
        id={modal.id}
        currentUser={user}
        db={db}
        onClose={onClose}
        onUpdateDb={onUpdateDb}
        onUpdateCurrentUser={onUpdateCurrentUser}
        onToast={onToast}
      />
    );
  }

  if (modal.type === 'restore') {
    const d = modal.data;
    return (
      <Shell
        title="Restore backup?"
        onClose={onClose}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-100 font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onRestoreBackup(d)}
              className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
            >
              Replace my data
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-[#9090b0]">
          This backup has <strong>{d.products.length}</strong> products,{' '}
          <strong>{d.customers.length}</strong> customers, and <strong>{d.sales.length}</strong> orders.
        </p>
        <div className="rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:bg-[#3c3015] dark:text-[#f6ba4e]">
          Restoring replaces everything currently on this device.
        </div>
      </Shell>
    );
  }

  return null;
};

/* --- Sub-modals --- */

const DiscModal: React.FC<{
  modal: {type: 'disc-item'; pid: string} | {type: 'disc-cart'};
  db: DB;
  cart: Cart;
  currency: string;
  onClose: () => void;
  onUpdateCart: (u: (c: Cart) => Cart) => void;
}> = ({modal, db, cart, currency, onClose, onUpdateCart}) => {
  const isItem = modal.type === 'disc-item';
  const existingItem = isItem ? cart.items.find((i) => i.pid === modal.pid) : null;
  const prod = isItem ? db.products.find((p) => p.id === modal.pid) : null;
  const [dtype, setDtype] = useState<DiscountType>(isItem ? existingItem?.dtype || 'amt' : cart.disc.type);
  const [dval, setDval] = useState<string>(
    String((isItem ? existingItem?.dval : cart.disc.value) || ''),
  );

  const handleSave = () => {
    let v = Math.max(0, num(dval));
    if (dtype === 'pct') v = Math.min(v, 100);
    onUpdateCart((prev) => {
      if (isItem) {
        return {
          ...prev,
          items: prev.items.map((it) => (it.pid === modal.pid ? {...it, dtype, dval: v} : it)),
        };
      }
      return {...prev, disc: {type: dtype, value: v}};
    });
    onClose();
  };

  const handleRemove = () => {
    onUpdateCart((prev) => {
      if (isItem) {
        return {
          ...prev,
          items: prev.items.map((it) => (it.pid === modal.pid ? {...it, dval: 0} : it)),
        };
      }
      return {...prev, disc: {type: 'amt', value: 0}};
    });
    onClose();
  };

  const hadVal = isItem ? !!existingItem?.dval : !!cart.disc.value;

  return (
    <Shell
      title={isItem ? `Discount · ${prod?.name || 'item'}` : 'Order discount'}
      onClose={onClose}
      footer={
        <>
          {hadVal && (
            <button
              type="button"
              onClick={handleRemove}
              className="h-11 rounded-xl bg-rose-50 px-4 text-sm font-semibold text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]"
            >
              Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
          >
            Apply
          </button>
        </>
      }
    >
      <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
        <button
          type="button"
          onClick={() => setDtype('amt')}
          className={`h-10 flex-1 rounded-lg text-sm font-semibold ${
            dtype === 'amt' ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]' : 'text-slate-500'
          }`}
        >
          {currency} Amount
        </button>
        <button
          type="button"
          onClick={() => setDtype('pct')}
          className={`h-10 flex-1 rounded-lg text-sm font-semibold ${
            dtype === 'pct' ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]' : 'text-slate-500'
          }`}
        >
          % Percent
        </button>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Discount value</span>
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={dval}
          onChange={(e) => setDval(e.target.value)}
          placeholder="0"
          className="font-mono-num h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
    </Shell>
  );
};

const TaxModal: React.FC<{
  cart: Cart;
  currency: string;
  onClose: () => void;
  onUpdateCart: (u: (c: Cart) => Cart) => void;
}> = ({cart, currency, onClose, onUpdateCart}) => {
  const [name, setName] = useState(cart.tax?.name || 'Service charge');
  const [type, setType] = useState<DiscountType>(cart.tax?.type || 'pct');
  const [value, setValue] = useState(String(cart.tax?.value || ''));

  const handleSave = () => {
    const v = Math.max(0, num(value));
    onUpdateCart((prev) => ({
      ...prev,
      tax: v ? {name: name.trim() || 'Tax', type, value: v} : null,
    }));
    onClose();
  };

  return (
    <Shell
      title="Extra tax or charge"
      onClose={onClose}
      footer={
        <>
          {cart.tax && (
            <button
              type="button"
              onClick={() => {
                onUpdateCart((prev) => ({...prev, tax: null}));
                onClose();
              }}
              className="h-11 rounded-xl bg-rose-50 px-4 text-sm font-semibold text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]"
            >
              Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
          >
            Apply
          </button>
        </>
      }
    >
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
        <button
          type="button"
          onClick={() => setType('pct')}
          className={`h-10 flex-1 rounded-lg text-sm font-semibold ${
            type === 'pct' ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]' : 'text-slate-500'
          }`}
        >
          % Percent
        </button>
        <button
          type="button"
          onClick={() => setType('amt')}
          className={`h-10 flex-1 rounded-lg text-sm font-semibold ${
            type === 'amt' ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]' : 'text-slate-500'
          }`}
        >
          {currency} Amount
        </button>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Value</span>
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="0"
          className="font-mono-num h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
    </Shell>
  );
};

const CheckoutModal: React.FC<{
  db: DB;
  cart: Cart;
  currency: string;
  onClose: () => void;
  onConfirmSale: (recv: number, method: string) => void;
}> = ({db, cart, currency, onClose, onConfirmSale}) => {
  const c = calcCart(cart, db);
  const cu = db.customers.find((x) => x.id === cart.customerId);
  const [method, setMethod] = useState('Cash');
  const [recv, setRecv] = useState(String(c.total));
  const methods = ['Cash', 'bKash', 'Nagad', 'Card'];
  const r = num(recv);

  return (
    <Shell
      title="Checkout"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => onConfirmSale(r, method)}
          className="h-12 flex-1 rounded-2xl bg-indigo-600 text-base font-bold text-white hover:bg-indigo-500 dark:bg-[#8c88ff] dark:text-[#13113a]"
        >
          Confirm sale
        </button>
      }
    >
      <div>
        <div className="text-xs font-medium text-slate-500 dark:text-[#9090b0]">Total to pay</div>
        <div className="font-mono-num text-3xl font-bold text-indigo-600 dark:text-[#8c88ff]">
          {currency} {fmt(c.total)}
        </div>
        <div className="text-sm text-slate-500 dark:text-[#9090b0]">{cu ? cu.name : 'Walk-in customer'}</div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Payment method</span>
        <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`h-10 flex-1 rounded-lg text-xs font-semibold transition ${
                method === m
                  ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]'
                  : 'text-slate-600 dark:text-[#9090b0]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Amount received</span>
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={recv}
          onChange={(e) => setRecv(e.target.value)}
          className="font-mono-num h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-lg font-semibold outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setRecv(String(c.total))}
          className="h-9 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
        >
          Exact amount
        </button>
        <button
          type="button"
          onClick={() => setRecv('0')}
          className="h-9 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
        >
          Pay later (due)
        </button>
      </div>

      <div className="flex items-center gap-2.5 text-sm">
        {r >= c.total ? (
          <>
            <span className="font-semibold text-emerald-600 dark:text-[#43d49c]">Change:</span>
            <span className="font-mono-num font-bold">
              {currency} {fmt(r - c.total)}
            </span>
          </>
        ) : (
          <>
            <span className="font-semibold text-amber-600 dark:text-[#f6ba4e]">Due:</span>
            <span className="font-mono-num font-bold">
              {currency} {fmt(c.total - r)}
            </span>
            {!cart.customerId && (
              <span className="text-xs text-slate-500 dark:text-[#9090b0]">Select a customer first</span>
            )}
          </>
        )}
      </div>
    </Shell>
  );
};

const ReceiptModal: React.FC<{
  sale: Sale;
  fresh: boolean;
  db: DB;
  isAdmin: boolean;
  onClose: () => void;
  onUpdateDb: (u: (d: DB) => DB) => void;
  onVoidSale: (id: string) => void;
  onToast: (m: string) => void;
}> = ({sale, fresh, db, isAdmin, onClose, onUpdateDb, onVoidSale, onToast}) => {
  const cu = db.customers.find((c) => c.id === sale.customerId);
  const [waNo, setWaNo] = useState(cu?.whatsapp || cu?.phone || '');
  const [msUser, setMsUser] = useState(cu?.messenger || '');
  const [armedVoid, setArmedVoid] = useState(false);

  useEffect(() => {
    if (!armedVoid) return;
    const t = setTimeout(() => setArmedVoid(false), 3500);
    return () => clearTimeout(t);
  }, [armedVoid]);

  const rows = receiptPreviewRows(sale, db.settings);
  const txt = shareText(sale, db.settings);
  const cols = paperCols(db.settings);
  const rawbt = rawbtHref(sale, db.settings);

  const handlePrintBt = () => {
    printSale(
      sale,
      db,
      (printerName) => onUpdateDb((prev) => ({...prev, settings: {...prev.settings, printerName}})),
      onToast,
    );
  };

  const handleCopy = async () => {
    const ok = await copyText(txt);
    onToast(ok ? 'Invoice copied' : 'Could not copy');
  };

  const handleMsgr = () => {
    copyText(txt).then((ok) => {
      onToast(ok ? 'Invoice copied. Paste it in Messenger.' : 'Could not copy the invoice');
    });
  };

  return (
    <Shell
      title={`Invoice #${sale.no}`}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
        >
          {fresh ? 'New sale' : 'Done'}
        </button>
      }
    >
      {fresh && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-700 dark:bg-[#11362c] dark:text-[#43d49c]">
          <Check className="h-4 w-4" />
          Sale #{sale.no} saved
        </div>
      )}
      {sale.void && (
        <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]">
          This order is void
        </div>
      )}

      <div className="flex justify-center overflow-x-auto py-1">
        <div
          className="thermal-paper rounded bg-white px-2.5 py-3.5 text-[#111] shadow-md"
          style={
            {
              fontFamily: 'var(--font-mono)',
              fontSize: db.settings.paper === 80 ? '11px' : '12px',
              lineHeight: 1.35,
              width: `calc(${cols} * 1ch + 20px)`,
              '--paper-width': `${db.settings.paper}mm`,
            } as React.CSSProperties
          }
        >
          {rows.map((r, idx) => (
            <div
              key={idx}
              className={`whitespace-pre ${r.bold ? 'font-bold' : ''} ${r.big ? 'text-[1.6em] leading-tight' : ''}`}
            >
              {r.text}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handlePrintBt}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
      >
        <Bluetooth className="h-4 w-4" />
        Print{db.settings.printerName ? ` · ${db.settings.printerName}` : ' (Bluetooth)'}
      </button>

      <div className="space-y-3 rounded-2xl border border-slate-200 p-3.5 dark:border-[#28284c]">
        <div className="text-xs font-semibold text-slate-600 dark:text-[#9090b0]">Send invoice</div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">WhatsApp number</span>
            <input
              type="tel"
              value={waNo}
              onChange={(e) => setWaNo(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-[#28284c] dark:bg-[#0f0f22]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">Messenger username</span>
            <input
              type="text"
              value={msUser}
              onChange={(e) => setMsUser(e.target.value)}
              placeholder="optional"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-[#28284c] dark:bg-[#0f0f22]"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={waHref(waNo, txt)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </a>
          <a
            href={msgrHref(msUser)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleMsgr}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            <MessageCircle className="h-4 w-4" />
            Messenger
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            <Copy className="h-4 w-4" />
            Copy
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
        >
          <Printer className="h-3.5 w-3.5" />
          Browser print
        </button>
        {rawbt && (
          <a
            href={rawbt}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            RawBT app
          </a>
        )}
      </div>

      {isAdmin && !sale.void && sale.id !== 'test' && (
        <button
          type="button"
          onClick={() => {
            if (!armedVoid) {
              setArmedVoid(true);
              return;
            }
            setArmedVoid(false);
            onVoidSale(sale.id);
          }}
          className={`h-10 w-full rounded-xl text-sm font-semibold transition ${
            armedVoid
              ? 'bg-rose-600 text-white'
              : 'bg-rose-50 text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]'
          }`}
        >
          {armedVoid ? 'Tap again to void this order' : 'Void order'}
        </button>
      )}
    </Shell>
  );
};

const ProductModal: React.FC<{
  id?: string;
  db: DB;
  currency: string;
  onClose: () => void;
  onUpdateDb: (u: (d: DB) => DB) => void;
  onUpdateCart: (u: (c: Cart) => Cart) => void;
  onToast: (m: string) => void;
}> = ({id, db, currency, onClose, onUpdateDb, onUpdateCart, onToast}) => {
  const existing = id ? db.products.find((p) => p.id === id) : null;
  const [name, setName] = useState(existing?.name || '');
  const [sku, setSku] = useState(existing?.sku || '');
  const [category, setCategory] = useState(existing?.category || '');
  const [cost, setCost] = useState(existing ? String(existing.cost) : '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [stock, setStock] = useState(existing ? String(existing.stock) : '');
  const [unit, setUnit] = useState(existing?.unit || 'pcs');
  const [alert, setAlert] = useState(String(existing?.alert ?? db.settings.lowStock));
  const [armedDel, setArmedDel] = useState(false);

  const cats = Array.from(new Set(db.products.map((x) => x.category).filter(Boolean)));
  const cNum = Math.max(0, num(cost));
  const pNum = Math.max(0, num(price));
  const sNum = Math.max(0, Math.floor(num(stock)));

  const handleSave = () => {
    const clean = name.trim();
    if (!clean) {
      onToast('Enter a product name');
      return;
    }
    const rec = {
      name: clean,
      sku: sku.trim(),
      category: category.trim(),
      unit: unit.trim() || 'pcs',
      cost: cNum,
      price: pNum,
      stock: sNum,
      alert: Math.max(0, Math.floor(num(alert))),
    };
    onUpdateDb((prev) => {
      if (id) {
        return {
          ...prev,
          products: prev.products.map((p) => {
            if (p.id !== id) return p;
            const updated = {...p, ...rec};
            delete updated.sample;
            return updated;
          }),
        };
      }
      return {
        ...prev,
        products: [{id: uid(), ts: Date.now(), ...rec}, ...prev.products],
      };
    });
    onToast(pNum < cNum ? 'Saved. Sale price is below cost price.' : 'Product saved');
    onClose();
  };

  const handleDel = () => {
    if (!id) return;
    if (!armedDel) {
      setArmedDel(true);
      return;
    }
    onUpdateDb((prev) => ({...prev, products: prev.products.filter((p) => p.id !== id)}));
    onUpdateCart((prev) => ({...prev, items: prev.items.filter((i) => i.pid !== id)}));
    onClose();
  };

  return (
    <Shell
      title={id ? 'Edit product' : 'New product'}
      onClose={onClose}
      footer={
        <>
          {id && (
            <button
              type="button"
              onClick={handleDel}
              className={`flex h-11 items-center justify-center rounded-xl px-3.5 text-sm font-semibold ${
                armedDel ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]'
              }`}
            >
              {armedDel ? 'Tap to delete' : <Trash2 className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
          >
            Save product
          </button>
        </>
      }
    >
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Product name</span>
        <input
          type="text"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">SKU / barcode</span>
          <input
            type="text"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Category</span>
          <input
            type="text"
            list="catList"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
          />
          <datalist id="catList">
            {cats.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Cost price</span>
          <input
            type="text"
            inputMode="decimal"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Sale price</span>
          <input
            type="text"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Stock quantity</span>
          <input
            type="text"
            inputMode="numeric"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Unit</span>
          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="pcs, kg, ltr"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
          />
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Low stock alert at</span>
        <input
          type="text"
          inputMode="numeric"
          value={alert}
          onChange={(e) => setAlert(e.target.value)}
          className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono-num dark:border-[#28284c] dark:bg-[#0f0f22]">
        <span className="text-slate-500 dark:text-[#9090b0]">Total cost price</span>
        <strong className="text-right">
          {currency} {fmt(cNum * sNum)}
        </strong>
        <span className="text-slate-500 dark:text-[#9090b0]">Total sale price</span>
        <strong className="text-right">
          {currency} {fmt(pNum * sNum)}
        </strong>
        <span className="text-slate-500 dark:text-[#9090b0]">Expected profit</span>
        <strong
          className={`text-right ${
            pNum - cNum < 0 ? 'text-rose-600 dark:text-[#ff6a70]' : 'text-emerald-600 dark:text-[#43d49c]'
          }`}
        >
          {currency} {fmt((pNum - cNum) * sNum)}
        </strong>
      </div>
    </Shell>
  );
};

const StockModal: React.FC<{
  id: string;
  db: DB;
  onClose: () => void;
  onUpdateDb: (u: (d: DB) => DB) => void;
  onToast: (m: string) => void;
}> = ({id, db, onClose, onUpdateDb, onToast}) => {
  const p = db.products.find((x) => x.id === id);
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState(p ? String(p.cost) : '');
  if (!p) return null;

  const handleSave = () => {
    const q = Math.floor(num(qty));
    if (q <= 0) {
      onToast('Enter a quantity');
      return;
    }
    const nc = num(cost);
    onUpdateDb((prev) => ({
      ...prev,
      products: prev.products.map((x) =>
        x.id === id ? {...x, stock: x.stock + q, cost: nc > 0 ? nc : x.cost} : x,
      ),
    }));
    onToast(`Added ${q} to ${p.name}`);
    onClose();
  };

  return (
    <Shell
      title={`Add stock · ${p.name}`}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={handleSave}
          className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
        >
          Add to stock
        </button>
      }
    >
      <div className="text-sm text-slate-600 dark:text-[#9090b0]">
        In stock now: <strong>{p.stock} {p.unit || 'pcs'}</strong>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Quantity to add</span>
        <input
          type="text"
          inputMode="numeric"
          autoFocus
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder="0"
          className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">
          Cost price per unit (new purchase)
        </span>
        <input
          type="text"
          inputMode="decimal"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
    </Shell>
  );
};

const CustomerModal: React.FC<{
  id?: string;
  selectOnCreate: boolean;
  db: DB;
  onClose: () => void;
  onUpdateDb: (u: (d: DB) => DB) => void;
  onUpdateCart: (u: (c: Cart) => Cart) => void;
  onToast: (m: string) => void;
}> = ({id, selectOnCreate, db, onClose, onUpdateDb, onUpdateCart, onToast}) => {
  const existing = id ? db.customers.find((c) => c.id === id) : null;
  const [name, setName] = useState(existing?.name || '');
  const [phone, setPhone] = useState(existing?.phone || '');
  const [whatsapp, setWhatsapp] = useState(existing?.whatsapp || '');
  const [messenger, setMessenger] = useState(existing?.messenger || '');
  const [address, setAddress] = useState(existing?.address || '');
  const [armedDel, setArmedDel] = useState(false);

  const handleSave = () => {
    const cn = name.trim();
    if (!cn) {
      onToast('Enter a name');
      return;
    }
    const rec = {
      name: cn,
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      messenger: messenger.trim(),
      address: address.trim(),
    };
    if (id) {
      onUpdateDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? {...c, ...rec} : c)),
      }));
    } else {
      const newId = uid();
      onUpdateDb((prev) => ({
        ...prev,
        customers: [{id: newId, due: 0, ts: Date.now(), ...rec}, ...prev.customers],
      }));
      if (selectOnCreate) {
        onUpdateCart((prev) => ({...prev, customerId: newId}));
      }
    }
    onClose();
  };

  const handleDel = () => {
    if (!id) return;
    if (!armedDel) {
      setArmedDel(true);
      return;
    }
    onUpdateDb((prev) => ({...prev, customers: prev.customers.filter((c) => c.id !== id)}));
    onUpdateCart((prev) => (prev.customerId === id ? {...prev, customerId: ''} : prev));
    onClose();
  };

  return (
    <Shell
      title={id ? 'Edit customer' : 'New customer'}
      onClose={onClose}
      footer={
        <>
          {id && (
            <button
              type="button"
              onClick={handleDel}
              className={`flex h-11 items-center justify-center rounded-xl px-3.5 text-sm font-semibold ${
                armedDel ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]'
              }`}
            >
              {armedDel ? 'Tap to delete' : <Trash2 className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
          >
            Save customer
          </button>
        </>
      }
    >
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Name</span>
        <input
          type="text"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Phone</span>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">
          WhatsApp number (if different)
        </span>
        <input
          type="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Messenger username</span>
        <input
          type="text"
          value={messenger}
          onChange={(e) => setMessenger(e.target.value)}
          placeholder="m.me/username"
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Address</span>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
    </Shell>
  );
};

const CustViewModal: React.FC<{
  id: string;
  db: DB;
  user: User | null;
  currency: string;
  onClose: () => void;
  onUpdateDb: (u: (d: DB) => DB) => void;
  onOpenModal: (m: ModalState) => void;
  onToast: (m: string) => void;
}> = ({id, db, user, currency, onClose, onUpdateDb, onOpenModal, onToast}) => {
  const c = db.customers.find((x) => x.id === id);
  const [payAmt, setPayAmt] = useState(c ? String(c.due) : '');
  if (!c) return null;

  const sales = db.sales.filter((s) => s.customerId === c.id && !s.void);
  const spent = sales.reduce((a, s) => a + s.total, 0);

  const handleCollect = () => {
    const amt = Math.min(num(payAmt), c.due);
    if (amt <= 0) {
      onToast('Enter an amount');
      return;
    }
    onUpdateDb((prev) => ({
      ...prev,
      customers: prev.customers.map((x) =>
        x.id === id ? {...x, due: Math.max(0, r2(x.due - amt))} : x,
      ),
      payments: [
        {id: uid(), ts: Date.now(), customerId: id, amount: amt, user: user?.name || ''},
        ...prev.payments,
      ],
    }));
    setPayAmt(String(Math.max(0, r2(c.due - amt))));
    onToast(`Received ${currency} ${fmt(amt)}`);
  };

  return (
    <Shell
      title={c.name}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => onOpenModal({type: 'customer', id: c.id})}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 font-semibold dark:border-[#28284c] dark:bg-[#1e1e3b]"
        >
          <Edit3 className="h-4 w-4" />
          Edit
        </button>
      }
    >
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#28284c] dark:bg-[#0f0f22]">
          <div className="text-xs text-slate-500">Orders</div>
          <div className="font-mono-num text-base font-bold">{sales.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#28284c] dark:bg-[#0f0f22]">
          <div className="text-xs text-slate-500">Total spent</div>
          <div className="font-mono-num text-base font-bold">
            {currency} {fmt(spent)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#28284c] dark:bg-[#0f0f22]">
          <div className="text-xs text-slate-500">Due</div>
          <div
            className={`font-mono-num text-base font-bold ${
              c.due > 0 ? 'text-amber-600 dark:text-[#f6ba4e]' : ''
            }`}
          >
            {currency} {fmt(c.due)}
          </div>
        </div>
      </div>

      <div className="text-xs text-slate-500 dark:text-[#9090b0]">
        {[c.phone, c.address].filter(Boolean).join(' · ') || 'No contact details'}
      </div>

      {c.due > 0 && (
        <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5 dark:border-[#28284c]">
          <div className="text-xs font-semibold text-slate-600 dark:text-[#9090b0]">Receive payment</div>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
              className="font-mono-num h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-[#28284c] dark:bg-[#0f0f22]"
            />
            <button
              type="button"
              onClick={handleCollect}
              className="h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
            >
              Receive
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2 rounded-2xl border border-slate-200 p-3.5 dark:border-[#28284c]">
        <div className="text-xs font-semibold text-slate-600 dark:text-[#9090b0]">Recent orders</div>
        {sales.length ? (
          <div className="divide-y divide-slate-100 text-xs font-mono-num dark:divide-[#28284c]">
            {sales.slice(0, 5).map((s) => (
              <div key={s.id} className="flex justify-between py-2">
                <span>
                  #{s.no} <span className="text-slate-500">{fmtDate(s.ts)}</span>
                </span>
                <span>
                  {currency} {fmt(s.total)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-500">No orders yet.</div>
        )}
      </div>
    </Shell>
  );
};

const ExpenseModal: React.FC<{
  onClose: () => void;
  onUpdateDb: (u: (d: DB) => DB) => void;
  onToast: (m: string) => void;
}> = ({onClose, onUpdateDb, onToast}) => {
  const [title, setTitle] = useState('');
  const [amt, setAmt] = useState('');

  const handleSave = () => {
    const clean = title.trim();
    const amount = num(amt);
    if (!clean || amount <= 0) {
      onToast('Enter a title and amount');
      return;
    }
    onUpdateDb((prev) => ({
      ...prev,
      expenses: [{id: uid(), ts: Date.now(), title: clean, amount}, ...prev.expenses],
    }));
    onClose();
  };

  return (
    <Shell
      title="Add expense"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={handleSave}
          className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
        >
          Save expense
        </button>
      }
    >
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">What was it for?</span>
        <input
          type="text"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Rent, electricity, salary"
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Amount</span>
        <input
          type="text"
          inputMode="decimal"
          value={amt}
          onChange={(e) => setAmt(e.target.value)}
          className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
    </Shell>
  );
};

const UserModal: React.FC<{
  id?: string;
  currentUser: User | null;
  db: DB;
  onClose: () => void;
  onUpdateDb: (u: (d: DB) => DB) => void;
  onUpdateCurrentUser: (u: User) => void;
  onToast: (m: string) => void;
}> = ({id, currentUser, db, onClose, onUpdateDb, onUpdateCurrentUser, onToast}) => {
  const existing = id ? db.users.find((u) => u.id === id) : null;
  const [name, setName] = useState(existing?.name || '');
  const [username, setUsername] = useState(existing?.username || '');
  const [pw, setPw] = useState('');
  const [role, setRole] = useState<UserRole>(existing?.role || 'cashier');
  const [active, setActive] = useState(existing ? existing.active : true);
  const [armedDel, setArmedDel] = useState(false);

  const handleSave = async () => {
    const un = username.trim().toLowerCase();
    const nm = name.trim();
    if (!un || !nm) {
      onToast('Enter a name and username');
      return;
    }
    if (db.users.some((u) => u.username.toLowerCase() === un && u.id !== id)) {
      onToast('That username is taken');
      return;
    }
    if (id && existing) {
      const others = db.users.filter((u) => u.id !== id && u.role === 'admin' && u.active).length;
      if ((role !== 'admin' || !active) && existing.role === 'admin' && !others) {
        onToast('Keep at least one active admin');
        return;
      }
      if (pw && pw.length < 4) {
        onToast('Use at least 4 characters');
        return;
      }
      const nextPass = pw ? await hashPw(pw) : existing.pass;
      const updatedUser: User = {...existing, name: nm, username: un, role, active, pass: nextPass};
      onUpdateDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === id ? updatedUser : u)),
      }));
      if (currentUser?.id === id) onUpdateCurrentUser(updatedUser);
      onClose();
    } else {
      if (pw.length < 4) {
        onToast('Use at least 4 characters');
        return;
      }
      const hashed = await hashPw(pw);
      onUpdateDb((prev) => ({
        ...prev,
        users: [...prev.users, {id: uid(), name: nm, username: un, pass: hashed, role, active: true}],
      }));
      onClose();
    }
  };

  const handleDel = () => {
    if (!id || id === currentUser?.id) return;
    if (!armedDel) {
      setArmedDel(true);
      return;
    }
    onUpdateDb((prev) => ({...prev, users: prev.users.filter((u) => u.id !== id)}));
    onClose();
  };

  return (
    <Shell
      title={id ? 'Edit user' : 'New user'}
      onClose={onClose}
      footer={
        <>
          {id && id !== currentUser?.id && (
            <button
              type="button"
              onClick={handleDel}
              className={`flex h-11 items-center justify-center rounded-xl px-3.5 text-sm font-semibold ${
                armedDel ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]'
              }`}
            >
              {armedDel ? 'Tap to delete' : <Trash2 className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="h-11 flex-1 rounded-xl bg-indigo-600 font-semibold text-white dark:bg-[#8c88ff] dark:text-[#13113a]"
          >
            Save user
          </button>
        </>
      }
    >
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Full name</span>
        <input
          type="text"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Username</span>
        <input
          type="text"
          autoCapitalize="none"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">
          {id ? 'New password (leave empty to keep)' : 'Password'}
        </span>
        <input
          type="password"
          autoComplete="new-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
        />
      </label>
      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Role</span>
        <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
          {(['cashier', 'admin'] as UserRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`h-9 flex-1 rounded-lg text-xs font-semibold capitalize ${
                role === r ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]' : 'text-slate-500'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      {id && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Active"
            onClick={() => setActive((v) => !v)}
            className={`relative h-7 w-12 rounded-full border transition ${
              active
                ? 'border-transparent bg-indigo-600 dark:bg-[#8c88ff]'
                : 'border-slate-300 bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]'
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                active ? 'left-6 bg-white dark:bg-[#13113a]' : 'left-0.5 bg-slate-500 dark:bg-[#9090b0]'
              }`}
            />
          </button>
          <span className="text-sm">Can sign in</span>
        </div>
      )}
    </Shell>
  );
};
