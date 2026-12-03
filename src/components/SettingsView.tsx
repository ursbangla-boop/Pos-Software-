import React, {useEffect, useState} from 'react';
import {Bluetooth, Copy, Download, LogOut, Plus, Printer, Upload} from 'lucide-react';
import {btConnect, btMsg, copyText, printSale, testSale} from '../lib/receipt';
import {backupFileName, fmtDate, hashPw, num, parseBackup} from '../lib/storage';
import type {DB, ModalState, PrintMode, ThemeMode, User} from '../types/pos';
import {ApkExportPanel} from './ApkExportPanel';

interface SettingsViewProps {
  db: DB;
  user: User;
  isAdmin: boolean;
  onUpdateDb: (updater: (prev: DB) => DB) => void;
  onOpenModal: (modal: ModalState) => void;
  onLogout: () => void;
  onResetAll: () => void;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  user,
  isAdmin,
  onUpdateDb,
  onOpenModal,
  onLogout,
  onResetAll,
  onToast,
}) => {
  const s = db.settings;
  const [shop, setShop] = useState(s.shop);
  const [address, setAddress] = useState(s.address);
  const [phone, setPhone] = useState(s.phone);
  const [footer, setFooter] = useState(s.footer);
  const [currency, setCurrency] = useState(s.currency);
  const [vatRate, setVatRate] = useState(String(s.vatRate));
  const [lowStock, setLowStock] = useState(String(s.lowStock));
  const [vatOn, setVatOn] = useState(s.vatOn);
  const [tables, setTables] = useState(s.tables.join(', '));
  const [newPw, setNewPw] = useState('');
  const [restoreText, setRestoreText] = useState('');
  const [armedReset, setArmedReset] = useState(false);

  useEffect(() => {
    if (!armedReset) return;
    const t = setTimeout(() => setArmedReset(false), 3500);
    return () => clearTimeout(t);
  }, [armedReset]);

  const handleSaveShop = () => {
    const parsedTables = tables
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    onUpdateDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        shop: shop.trim() || 'My Shop',
        address: address.trim(),
        phone: phone.trim(),
        footer: footer.trim(),
        currency: currency.trim() || '৳',
        vatRate: Math.max(0, num(vatRate)),
        lowStock: Math.max(0, Math.floor(num(lowStock))),
        vatOn,
        tables: parsedTables,
      },
    }));
    onToast('Settings saved');
  };

  const handleBtConnect = async () => {
    try {
      const name = await btConnect(true, (printerName) => {
        onUpdateDb((prev) => ({...prev, settings: {...prev.settings, printerName}}));
      });
      onToast(`Connected to ${name}`);
    } catch (err) {
      onToast(btMsg(err));
    }
  };

  const handleBtTest = async () => {
    await printSale(
      testSale(user.name),
      db,
      (printerName) => onUpdateDb((prev) => ({...prev, settings: {...prev.settings, printerName}})),
      onToast,
    );
  };

  const handleChangePw = async () => {
    if (newPw.length < 4) {
      onToast('Use at least 4 characters');
      return;
    }
    const hashed = await hashPw(newPw);
    onUpdateDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === user.id ? {...u, pass: hashed} : u)),
    }));
    setNewPw('');
    onToast('Password changed');
  };

  const exportJson = () => JSON.stringify({app: 'dokan-pos', exported: new Date().toISOString(), data: db});

  const handleBackupDl = () => {
    const blob = new Blob([exportJson()], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    onUpdateDb((prev) => ({...prev, settings: {...prev.settings, lastBackup: Date.now()}}));
    onToast('Backup saved');
  };

  const handleBackupCopy = async () => {
    const ok = await copyText(exportJson());
    if (ok) {
      onUpdateDb((prev) => ({...prev, settings: {...prev.settings, lastBackup: Date.now()}}));
      onToast('Backup copied. Paste it into a note or chat.');
    } else {
      onToast('Could not copy');
    }
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseBackup(String(reader.result || ''));
      if (!parsed) {
        onToast('That is not a valid backup');
        return;
      }
      onOpenModal({type: 'restore', data: parsed});
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRestorePaste = () => {
    const parsed = parseBackup(restoreText);
    if (!parsed) {
      onToast('That is not a valid backup');
      return;
    }
    onOpenModal({type: 'restore', data: parsed});
  };

  const handleReset = () => {
    if (!armedReset) {
      setArmedReset(true);
      return;
    }
    setArmedReset(false);
    onResetAll();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-8">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Android App &amp; APK Export</h3>
        <ApkExportPanel shopName={s.shop} onToast={onToast} />
      </section>

      {isAdmin && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
          <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Shop details</h3>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Shop name</span>
            <input
              type="text"
              value={shop}
              onChange={(e) => setShop(e.target.value)}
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
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Receipt footer</span>
            <input
              type="text"
              value={footer}
              onChange={(e) => setFooter(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Currency symbol</span>
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">VAT rate %</span>
              <input
                type="text"
                inputMode="decimal"
                value={vatRate}
                onChange={(e) => setVatRate(e.target.value)}
                className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Low stock alert at</span>
              <input
                type="text"
                inputMode="numeric"
                value={lowStock}
                onChange={(e) => setLowStock(e.target.value)}
                className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
              />
            </label>
            <div className="flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-[#9090b0]">VAT on by default</span>
              <div className="flex h-11 items-center">
                <button
                  type="button"
                  role="switch"
                  aria-checked={vatOn}
                  aria-label="VAT on by default"
                  onClick={() => setVatOn((v) => !v)}
                  className={`relative h-7 w-12 rounded-full border transition ${
                    vatOn
                      ? 'border-transparent bg-indigo-600 dark:bg-[#8c88ff]'
                      : 'border-slate-300 bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                      vatOn ? 'left-6 bg-white dark:bg-[#13113a]' : 'left-0.5 bg-slate-500 dark:bg-[#9090b0]'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">
              Tables (comma separated, optional)
            </span>
            <input
              type="text"
              value={tables}
              onChange={(e) => setTables(e.target.value)}
              placeholder="T1, T2, T3"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
            />
          </label>
          <button
            type="button"
            onClick={handleSaveShop}
            className="h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 dark:bg-[#8c88ff] dark:text-[#13113a]"
          >
            Save shop settings
          </button>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
        <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Receipt printer</h3>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Paper size</span>
          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
            {([58, 80] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateDb((prev) => ({...prev, settings: {...prev.settings, paper: sz}}))}
                className={`h-9 flex-1 rounded-lg text-xs font-semibold transition ${
                  s.paper === sz
                    ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]'
                    : 'text-slate-600 dark:text-[#9090b0]'
                }`}
              >
                {sz} mm
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Print style</span>
          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
            {([
              ['text', 'Text (fast)'],
              ['image', 'Image (Bangla ৳)'],
            ] as Array<[PrintMode, string]>).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateDb((prev) => ({...prev, settings: {...prev.settings, printMode: mode}}))}
                className={`h-9 flex-1 rounded-lg text-xs font-semibold transition ${
                  s.printMode === mode
                    ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]'
                    : 'text-slate-600 dark:text-[#9090b0]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-[#9090b0]">
          Text mode prints plain English letters and shows ৳ as Tk. Image mode prints Bangla text and ৳.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleBtConnect}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            <Bluetooth className="h-4 w-4" />
            {s.printerName ? 'Change printer' : 'Connect printer'}
          </button>
          <button
            type="button"
            onClick={handleBtTest}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            <Printer className="h-4 w-4" />
            Test print
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-[#9090b0]">
          {s.printerName ? `Last printer: ${s.printerName}. ` : ''}
          Works with BLE thermal printers in Chrome on Android.
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
        <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Appearance</h3>
        <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
          {(['auto', 'dark', 'light'] as ThemeMode[]).map((theme) => (
            <button
              key={theme}
              type="button"
              onClick={() => onUpdateDb((prev) => ({...prev, settings: {...prev.settings, theme}}))}
              className={`h-9 flex-1 rounded-lg text-xs font-semibold capitalize transition ${
                s.theme === theme
                  ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]'
                  : 'text-slate-600 dark:text-[#9090b0]'
              }`}
            >
              {theme}
            </button>
          ))}
        </div>
      </section>

      {isAdmin && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Users</h3>
            <button
              type="button"
              onClick={() => onOpenModal({type: 'user'})}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          <div className="space-y-2">
            {db.users.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onOpenModal({type: 'user', id: u.id})}
                className="flex min-h-[54px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left dark:border-[#28284c] dark:bg-[#0f0f22]"
              >
                <div>
                  <div className="text-sm font-semibold">{u.name}</div>
                  <div className="font-mono-num text-xs text-slate-500 dark:text-[#9090b0]">@{u.username}</div>
                </div>
                <div className="text-xs font-semibold">
                  <span className={u.role === 'admin' ? 'text-indigo-600 dark:text-[#8c88ff]' : 'text-slate-500'}>
                    {u.role}
                  </span>
                  {!u.active && <span className="ml-2 text-rose-600 dark:text-[#ff6a70]">· Disabled</span>}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
        <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">My account</h3>
        <div className="text-sm text-slate-600 dark:text-[#9090b0]">
          Signed in as <strong className="text-slate-900 dark:text-[#e9e9f6]">{user.name}</strong> (@{user.username})
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">New password</span>
          <input
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            autoComplete="new-password"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleChangePw}
            className="h-11 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            Change password
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </section>

      {isAdmin && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
          <h3 className="text-sm font-semibold text-slate-600 dark:text-[#9090b0]">Backup &amp; restore</h3>
          <p className="text-xs text-slate-500 dark:text-[#9090b0]">
            All data lives on this device. Last backup:{' '}
            <strong>{s.lastBackup ? fmtDate(s.lastBackup) : 'never'}</strong>.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleBackupDl}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 dark:bg-[#8c88ff] dark:text-[#13113a]"
            >
              <Download className="h-4 w-4" />
              Download backup
            </button>
            <button
              type="button"
              onClick={handleBackupCopy}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
            >
              <Copy className="h-4 w-4" />
              Copy backup
            </button>
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]">
              <Upload className="h-4 w-4" />
              Restore from file
              <input type="file" accept=".json,application/json" onChange={handleRestoreFile} className="sr-only" />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">
              Or paste backup text
            </span>
            <textarea
              value={restoreText}
              onChange={(e) => setRestoreText(e.target.value)}
              placeholder="Paste copied backup here"
              className="min-h-[84px] w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22]"
            />
          </label>
          <button
            type="button"
            onClick={handleRestorePaste}
            className="h-11 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
          >
            Restore from pasted text
          </button>

          <hr className="border-slate-200 dark:border-[#28284c]" />
          <button
            type="button"
            onClick={handleReset}
            className={`h-11 rounded-xl px-4 text-sm font-semibold transition ${
              armedReset
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-[#3c1d26] dark:text-[#ff6a70]'
            }`}
          >
            {armedReset ? 'Tap again to erase everything' : 'Erase all data'}
          </button>
        </section>
      )}
    </div>
  );
};
