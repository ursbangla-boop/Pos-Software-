import React, {useCallback, useEffect, useState} from 'react';
import {
  BarChart3,
  Download,
  Package,
  Receipt,
  Settings as SettingsIcon,
  ShoppingCart,
  Smartphone,
  Users,
} from 'lucide-react';
import {CartPanel} from './components/CartPanel';
import {CustomersView} from './components/CustomersView';
import {LoginView} from './components/LoginView';
import {OrdersView} from './components/OrdersView';
import {PosModals} from './components/PosModals';
import {ProductsView} from './components/ProductsView';
import {ReportsView} from './components/ReportsView';
import {SellView} from './components/SellView';
import {SettingsView} from './components/SettingsView';
import {useOnlineStatus, usePWAInstall} from './hooks/usePWAInstall';
import {
  calcCart,
  CART_KEY,
  defaultDB,
  emptyCart,
  hashPw,
  loadCart,
  loadDB,
  lsDel,
  lsGet,
  lsSet,
  r2,
  saveCart,
  saveDB,
  SESSION_KEY,
  storageOK,
  uid,
} from './lib/storage';
import type {Cart, DB, ModalState, Sale, TabKey, User} from './types/pos';

export default function App() {
  const [db, setDb] = useState<DB>(() => loadDB());
  const [cart, setCart] = useState<Cart>(() => loadCart());
  const [user, setUser] = useState<User | null>(null);
  const [booted, setBooted] = useState(false);
  const [tab, setTab] = useState<TabKey>('sell');
  const [cartOpen, setCartOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const isAdmin = !!(user && user.role === 'admin');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // First-boot admin password initialization + session restoration
  useEffect(() => {
    let mounted = true;
    (async () => {
      let currentDb = loadDB();
      const needsPass = currentDb.users.some((u) => u.pass === '');
      if (needsPass) {
        const defaultHash = await hashPw('1234');
        currentDb = {
          ...currentDb,
          users: currentDb.users.map((u) => (u.pass === '' ? {...u, pass: defaultHash} : u)),
        };
        saveDB(currentDb);
      }
      if (!mounted) return;
      setDb(currentDb);

      const sid = lsGet(SESSION_KEY);
      if (sid) {
        const found = currentDb.users.find((u) => u.id === sid && u.active);
        if (found) setUser(found);
      }
      setBooted(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Theme sync on <html>
  useEffect(() => {
    const apply = () => {
      const mode = db.settings.theme;
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const useDark = mode === 'dark' || (mode === 'auto' && prefersDark);
      document.documentElement.classList.toggle('dark', useDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', useDark ? '#0c0c1a' : '#ffffff');
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [db.settings.theme]);

  const updateDb = useCallback((updater: (prev: DB) => DB) => {
    setDb((prev) => {
      const next = updater(prev);
      saveDB(next);
      return next;
    });
  }, []);

  const updateCart = useCallback((updater: (prev: Cart) => Cart) => {
    setCart((prev) => {
      const next = updater(prev);
      saveCart(next);
      return next;
    });
  }, []);

  const handleLogin = (loggedUser: User) => {
    setUser(loggedUser);
    lsSet(SESSION_KEY, loggedUser.id);
    setTab('sell');
    if (
      loggedUser.role === 'admin' &&
      db.sales.length > 0 &&
      Date.now() - (db.settings.lastBackup || 0) > 3 * 864e5
    ) {
      setTimeout(() => showToast('Backup reminder: download a backup in Settings'), 800);
    }
  };

  const handleLogout = () => {
    setUser(null);
    lsDel(SESSION_KEY);
    setCartOpen(false);
  };

  const handleAddToCart = (pid: string, delta: number) => {
    const p = db.products.find((x) => x.id === pid);
    if (!p) return;
    const existing = cart.items.find((i) => i.pid === pid);
    const nextQty = (existing ? existing.qty : 0) + delta;
    if (nextQty <= 0) {
      updateCart((prev) => ({...prev, items: prev.items.filter((i) => i.pid !== pid)}));
    } else if (nextQty > p.stock) {
      showToast(`Only ${p.stock} in stock`);
    } else if (existing) {
      updateCart((prev) => ({
        ...prev,
        items: prev.items.map((i) => (i.pid === pid ? {...i, qty: nextQty} : i)),
      }));
    } else {
      updateCart((prev) => ({
        ...prev,
        items: [...prev.items, {pid, qty: 1, dtype: 'amt', dval: 0}],
      }));
    }
  };

  const handleConfirmSale = (recv: number, method: string) => {
    const c = calcCart(cart, db);
    if (!c.lines.length) return;
    if (recv < c.total && !cart.customerId) {
      showToast('Select a customer to sell on due');
      return;
    }
    for (const line of c.lines) {
      if (line.it.qty > line.p.stock) {
        showToast(`Not enough stock: ${line.p.name}`);
        return;
      }
    }

    const cu = db.customers.find((x) => x.id === cart.customerId);
    const paid = r2(Math.min(recv, c.total));
    const due = r2(c.total - paid);
    const change = r2(Math.max(0, recv - c.total));
    const sale: Sale = {
      id: uid(),
      no: db.settings.nextOrder,
      ts: Date.now(),
      customerId: cu ? cu.id : '',
      customerName: cu ? cu.name : '',
      table: cart.table || '',
      user: user?.name || '',
      items: c.lines.map((l) => ({
        pid: l.p.id,
        name: l.p.name,
        qty: l.it.qty,
        price: l.p.price,
        cost: l.p.cost,
        dtype: l.it.dtype,
        dval: l.it.dval,
        disc: l.d,
      })),
      subtotal: c.subtotal,
      itemDisc: c.itemDisc,
      disc: c.disc,
      vat: c.vat,
      vatRate: db.settings.vatRate,
      extra: c.extra,
      taxName: cart.tax ? cart.tax.name : '',
      total: c.total,
      paid,
      change,
      due,
      method,
      cost: c.cost,
      profit: c.profit,
      void: false,
    };

    const qtyByPid = new Map<string, number>();
    for (const l of c.lines) {
      qtyByPid.set(l.p.id, (qtyByPid.get(l.p.id) || 0) + l.it.qty);
    }

    updateDb((prev) => ({
      ...prev,
      settings: {...prev.settings, nextOrder: prev.settings.nextOrder + 1},
      products: prev.products.map((p) => {
        const deducted = qtyByPid.get(p.id);
        return deducted ? {...p, stock: p.stock - deducted} : p;
      }),
      customers:
        cu && due > 0
          ? prev.customers.map((x) => (x.id === cu.id ? {...x, due: r2((x.due || 0) + due)} : x))
          : prev.customers,
      sales: [sale, ...prev.sales],
    }));

    const freshCart = emptyCart();
    setCart(freshCart);
    saveCart(freshCart);
    setCartOpen(false);
    setModal({type: 'receipt', id: sale.id, fresh: true});
  };

  const handleVoidSale = (saleId: string) => {
    const s = db.sales.find((x) => x.id === saleId);
    if (!s || s.void) return;
    const restoreQty = new Map<string, number>();
    for (const it of s.items) {
      restoreQty.set(it.pid, (restoreQty.get(it.pid) || 0) + it.qty);
    }

    updateDb((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        const addBack = restoreQty.get(p.id);
        return addBack ? {...p, stock: p.stock + addBack} : p;
      }),
      customers:
        s.customerId && s.due > 0
          ? prev.customers.map((c) =>
              c.id === s.customerId ? {...c, due: Math.max(0, r2(c.due - s.due))} : c,
            )
          : prev.customers,
      sales: prev.sales.map((x) => (x.id === saleId ? {...x, void: true} : x)),
    }));
    showToast('Order voided, stock restored');
  };

  const handleRestoreBackup = (data: DB) => {
    saveDB(data);
    setDb(data);
    const keep = user ? data.users.find((u) => u.id === user.id && u.active) || null : null;
    setUser(keep);
    if (!keep) lsDel(SESSION_KEY);
    const freshCart = emptyCart();
    setCart(freshCart);
    lsSet(CART_KEY, JSON.stringify(freshCart));
    setModal(null);
    showToast('Backup restored');
  };

  const handleResetAll = async () => {
    const fresh = defaultDB(false);
    fresh.users[0].pass = await hashPw('1234');
    saveDB(fresh);
    setDb(fresh);
    const freshCart = emptyCart();
    setCart(freshCart);
    saveCart(freshCart);
    setUser(null);
    lsDel(SESSION_KEY);
    setTab('sell');
  };

  const handlePrimaryApkAction = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        showToast('Dokan POS installed');
        return;
      }
    }
    setModal({type: 'apk-export'});
  };

  if (!booted) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-[#0c0c1a] dark:text-[#9090b0]">
        Loading Dokan POS...
      </div>
    );
  }

  const tabs: Array<{id: TabKey; label: string; icon: React.ReactNode}> = [
    {id: 'sell', label: 'Sell', icon: <ShoppingCart className="h-5 w-5" />},
    {id: 'products', label: 'Products', icon: <Package className="h-5 w-5" />},
    {id: 'customers', label: 'Customers', icon: <Users className="h-5 w-5" />},
    {id: 'orders', label: 'Orders', icon: <Receipt className="h-5 w-5" />},
    ...(isAdmin ? [{id: 'reports' as TabKey, label: 'Reports', icon: <BarChart3 className="h-5 w-5" />}] : []),
    {id: 'settings', label: 'Settings', icon: <SettingsIcon className="h-5 w-5" />},
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50 text-slate-900 dark:bg-[#0c0c1a] dark:text-[#e9e9f6]">
      {!user ? (
        <LoginView
          shopName={db.settings.shop}
          users={db.users}
          onLogin={handleLogin}
          onOpenApkModal={() => setModal({type: 'apk-export'})}
        />
      ) : (
        <>
          {/* Clean 3-Zone Top Bar */}
          <header className="flex h-[52px] shrink-0 items-center justify-between gap-8 border-b border-slate-200 bg-white px-4 dark:border-[#28284c] dark:bg-[#14142a] md:px-6">
            <span className="truncate whitespace-nowrap text-base font-bold tracking-tight shrink-0">
              {db.settings.shop}
            </span>

            <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-3 text-sm font-medium transition-colors ${
                    tab === t.id
                      ? 'border-indigo-600 text-indigo-600 dark:border-[#8c88ff] dark:text-[#8c88ff]'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-[#9090b0] dark:hover:text-[#e9e9f6]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>

            <div className="shrink-0">
              <button
                type="button"
                onClick={handlePrimaryApkAction}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-500 whitespace-nowrap shrink-0 dark:bg-[#8c88ff] dark:text-[#13113a]"
              >
                {isInstallable ? <Download className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
                {isInstallable ? 'Install App' : isInstalled ? 'APK Export' : 'Get APK / App'}
              </button>
            </div>
          </header>

          {!storageOK && (
            <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-900 dark:bg-[#3c3015] dark:text-[#f6ba4e]">
              This browser is not saving data. Download a backup before closing.
            </div>
          )}

          {!isOnline && (
            <div className="bg-amber-500/15 px-4 py-1.5 text-center text-xs font-medium text-amber-800 dark:text-[#f6ba4e]">
              Offline Mode — Cached POS and local storage active
            </div>
          )}

          <main className="min-h-0 flex-1 overflow-y-auto px-4 pt-3.5 md:px-6">
            {tab === 'sell' && (
              <SellView
                db={db}
                cart={cart}
                isAdmin={isAdmin}
                onAddToCart={handleAddToCart}
                onRemoveLine={(pid) =>
                  updateCart((prev) => ({...prev, items: prev.items.filter((i) => i.pid !== pid)}))
                }
                onClearCart={() => updateCart(() => emptyCart())}
                onSelectCustomer={(customerId) => updateCart((prev) => ({...prev, customerId}))}
                onSelectTable={(table) => updateCart((prev) => ({...prev, table}))}
                onToggleVat={() => {
                  const current = calcCart(cart, db).vatOn;
                  updateCart((prev) => ({...prev, vatOn: !current}));
                }}
                onOpenModal={setModal}
                onOpenCartSheet={() => setCartOpen(true)}
              />
            )}
            {tab === 'products' && (
              <ProductsView
                db={db}
                isAdmin={isAdmin}
                onOpenModal={setModal}
                onClearSamples={() => {
                  const kept = db.products.filter((p) => !p.sample);
                  const keptIds = new Set(kept.map((p) => p.id));
                  updateDb((prev) => ({...prev, products: kept}));
                  updateCart((prev) => ({
                    ...prev,
                    items: prev.items.filter((i) => keptIds.has(i.pid)),
                  }));
                }}
              />
            )}
            {tab === 'customers' && <CustomersView db={db} onOpenModal={setModal} />}
            {tab === 'orders' && <OrdersView db={db} onOpenModal={setModal} />}
            {tab === 'reports' &&
              (isAdmin ? (
                <ReportsView
                  db={db}
                  onOpenModal={setModal}
                  onDeleteExpense={(id) =>
                    updateDb((prev) => ({
                      ...prev,
                      expenses: prev.expenses.filter((x) => x.id !== id),
                    }))
                  }
                />
              ) : (
                <SellView
                  db={db}
                  cart={cart}
                  isAdmin={isAdmin}
                  onAddToCart={handleAddToCart}
                  onRemoveLine={(pid) =>
                    updateCart((prev) => ({...prev, items: prev.items.filter((i) => i.pid !== pid)}))
                  }
                  onClearCart={() => updateCart(() => emptyCart())}
                  onSelectCustomer={(customerId) => updateCart((prev) => ({...prev, customerId}))}
                  onSelectTable={(table) => updateCart((prev) => ({...prev, table}))}
                  onToggleVat={() => {
                    const current = calcCart(cart, db).vatOn;
                    updateCart((prev) => ({...prev, vatOn: !current}));
                  }}
                  onOpenModal={setModal}
                  onOpenCartSheet={() => setCartOpen(true)}
                />
              ))}
            {tab === 'settings' && (
              <SettingsView
                db={db}
                user={user}
                isAdmin={isAdmin}
                onUpdateDb={updateDb}
                onOpenModal={setModal}
                onLogout={handleLogout}
                onResetAll={handleResetAll}
                onToast={showToast}
              />
            )}
          </main>

          {/* Mobile Bottom Tab Bar */}
          <nav
            aria-label="Mobile navigation"
            className="grid h-[56px] shrink-0 grid-flow-col auto-cols-fr border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom,0px)] dark:border-[#28284c] dark:bg-[#14142a] md:hidden"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 border-t-2 text-[10px] font-medium transition-colors ${
                  tab === t.id
                    ? 'border-indigo-600 text-indigo-600 dark:border-[#8c88ff] dark:text-[#8c88ff]'
                    : 'border-transparent text-slate-500 dark:text-[#9090b0]'
                }`}
              >
                {t.icon}
                <span className="whitespace-nowrap">{t.label}</span>
              </button>
            ))}
          </nav>

          {/* Mobile Fullscreen Cart Sheet */}
          {cartOpen && (
            <section
              aria-label="Cart"
              className="fixed inset-0 z-40 bg-slate-50 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] dark:bg-[#0c0c1a] lg:hidden"
            >
              <CartPanel
                db={db}
                cart={cart}
                sheet
                onCloseSheet={() => setCartOpen(false)}
                onChangeQty={handleAddToCart}
                onRemoveLine={(pid) =>
                  updateCart((prev) => ({...prev, items: prev.items.filter((i) => i.pid !== pid)}))
                }
                onClearCart={() => updateCart(() => emptyCart())}
                onSelectCustomer={(customerId) => updateCart((prev) => ({...prev, customerId}))}
                onSelectTable={(table) => updateCart((prev) => ({...prev, table}))}
                onToggleVat={() => {
                  const current = calcCart(cart, db).vatOn;
                  updateCart((prev) => ({...prev, vatOn: !current}));
                }}
                onOpenModal={setModal}
              />
            </section>
          )}
        </>
      )}

      <PosModals
        modal={modal}
        db={db}
        cart={cart}
        user={user}
        isAdmin={isAdmin}
        onClose={() => setModal(null)}
        onUpdateCart={updateCart}
        onUpdateDb={updateDb}
        onConfirmSale={handleConfirmSale}
        onVoidSale={handleVoidSale}
        onRestoreBackup={handleRestoreBackup}
        onUpdateCurrentUser={setUser}
        onOpenModal={setModal}
        onToast={showToast}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[100] max-w-[calc(100%-32px)] -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-center text-xs font-semibold text-white shadow-lg dark:bg-[#e9e9f6] dark:text-[#0c0c1a]"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
