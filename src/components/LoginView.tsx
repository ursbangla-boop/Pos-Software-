import React, {useState} from 'react';
import {Smartphone} from 'lucide-react';
import {verifyPw} from '../lib/storage';
import type {User} from '../types/pos';

interface LoginViewProps {
  shopName: string;
  users: User[];
  onLogin: (user: User) => void;
  onOpenApkModal: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({shopName, users, onLogin, onOpenApkModal}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const un = username.trim().toLowerCase();
    const u = users.find((x) => x.username.toLowerCase() === un && x.active);
    if (!u || !(await verifyPw(u.pass, password))) {
      setError('Wrong username or password.');
      setBusy(false);
      return;
    }
    setBusy(false);
    onLogin(u);
  };

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-4 py-8 bg-slate-50 text-slate-900 dark:bg-[#0c0c1a] dark:text-[#e9e9f6]">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-[#28284c] dark:bg-[#14142a]">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-indigo-600 dark:text-[#8c88ff]">Point of Sale</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Dokan POS</h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-[#9090b0]">{shopName}</p>
          </div>
          <button
            type="button"
            onClick={onOpenApkModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#28284c] dark:bg-[#1e1e3b] dark:text-[#e9e9f6] dark:hover:bg-[#26264f] whitespace-nowrap shrink-0"
          >
            <Smartphone className="h-4 w-4 text-indigo-600 dark:text-[#8c88ff]" />
            Android / APK
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Username</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none"
              autoComplete="username"
              placeholder="admin"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-base outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
            />
          </label>

          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-[#3c1d26] dark:text-[#ff6a70]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-12 w-full rounded-xl bg-indigo-600 font-semibold text-white transition hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-50 dark:bg-[#8c88ff] dark:text-[#13113a] dark:hover:bg-[#9c99ff]"
          >
            {busy ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="text-xs leading-relaxed text-slate-500 dark:text-[#9090b0]">
            First time? Sign in with <span className="font-mono-num font-semibold">admin</span> /{' '}
            <span className="font-mono-num font-semibold">1234</span>, then change your password in Settings.
          </p>
        </form>
      </div>
    </div>
  );
};
