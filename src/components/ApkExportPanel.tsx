import React, {useState} from 'react';
import {Check, Copy, Download, ExternalLink, FileCode2, FolderArchive, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {
  downloadStandaloneOfflineHtml,
  generateAndroidApkProjectZip,
  sanitizePackageId,
} from '../lib/apkBuilder';
import {copyText} from '../lib/receipt';

interface ApkExportPanelProps {
  shopName: string;
  onToast: (msg: string) => void;
}

export const ApkExportPanel: React.FC<ApkExportPanelProps> = ({shopName, onToast}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [appName, setAppName] = useState(shopName || 'Dokan POS');
  const [packageId, setPackageId] = useState('com.dokanpos.app');
  const [versionName, setVersionName] = useState('1.0.0');
  const [mode, setMode] = useState<'offline' | 'live'>('offline');
  const [buildingZip, setBuildingZip] = useState(false);
  const [buildingHtml, setBuildingHtml] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleInstallPwa = async () => {
    const ok = await install();
    if (ok) onToast('Dokan POS installed on your device');
  };

  const handleDownloadApkProject = async () => {
    setBuildingZip(true);
    try {
      await generateAndroidApkProjectZip({
        appName: appName.trim() || 'Dokan POS',
        packageId: sanitizePackageId(packageId),
        versionName: versionName.trim() || '1.0.0',
        versionCode: 1,
        mode,
        liveUrl: currentUrl,
      });
      onToast('Android APK project (.zip) downloaded');
    } catch {
      onToast('Failed to prepare Android project package');
    } finally {
      setBuildingZip(false);
    }
  };

  const handleDownloadOfflineHtml = async () => {
    setBuildingHtml(true);
    try {
      await downloadStandaloneOfflineHtml(appName.trim() || 'Dokan POS');
      onToast('Offline HTML downloaded');
    } catch {
      onToast('Failed to download offline HTML');
    } finally {
      setBuildingHtml(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    const ok = await copyText(currentUrl);
    if (ok) {
      setCopiedUrl(true);
      onToast('App URL copied');
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <div className="space-y-4">
      {/* Direct Android / Mobile Installation */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-[#393972] dark:bg-[#191938]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-bold text-indigo-950 dark:text-[#e9e9f6]">
              <Smartphone className="h-4 w-4 text-indigo-600 dark:text-[#8c88ff]" />
              Install Directly on Android (Instant App)
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-indigo-900/80 dark:text-[#b4b4d4]">
              Installs on your Android home screen in full-screen standalone mode and works 100% offline — no Play Store or Unknown Sources warning needed.
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-[#43d49c]">
              <Check className="h-4 w-4" />
              Already running in installed app mode
            </span>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={handleInstallPwa}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 dark:bg-[#8c88ff] dark:text-[#13113a]"
            >
              <Download className="h-4 w-4" />
              Install App Now
            </button>
          ) : isIOS ? (
            <div className="text-xs text-slate-700 dark:text-[#c7c7e2]">
              On iPhone/iPad Safari: tap <strong>Share</strong> then <strong>Add to Home Screen</strong>.
            </div>
          ) : (
            <div className="text-xs text-slate-700 dark:text-[#c7c7e2]">
              In Android Chrome: tap the <strong>⋮ Menu</strong> (top right) and select{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </div>
          )}
        </div>
      </div>

      {/* Downloadable Android Studio / GitHub APK Builder Project */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#28284c] dark:bg-[#14142a]">
        <h4 className="flex items-center gap-2 text-sm font-bold">
          <FolderArchive className="h-4 w-4 text-indigo-600 dark:text-[#8c88ff]" />
          Download Android APK Build Package (.zip)
        </h4>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-[#9090b0]">
          Because this web server does not contain the Android SDK compiler, it cannot output a binary <code className="font-mono-num">.apk</code> directly. Download this ready-to-compile Android WebView project (includes offline POS bundle, Bluetooth/RawBT &amp; WhatsApp intent support, icons, and a one-click GitHub Actions APK builder).
        </p>

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">App name</span>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Android Package ID</span>
            <input
              type="text"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              placeholder="com.dokanpos.app"
              className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
            />
          </label>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">Version</span>
            <input
              type="text"
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-indigo-500 dark:border-[#28284c] dark:bg-[#0f0f22] dark:focus:border-[#8c88ff]"
            />
          </label>
          <div className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-[#9090b0]">APK WebView mode</span>
            <div className="flex h-11 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-[#28284c] dark:bg-[#0f0f22]">
              <button
                type="button"
                onClick={() => setMode('offline')}
                className={`flex-1 rounded-lg text-xs font-semibold transition ${
                  mode === 'offline'
                    ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]'
                    : 'text-slate-600 dark:text-[#9090b0]'
                }`}
              >
                Offline bundled
              </button>
              <button
                type="button"
                onClick={() => setMode('live')}
                className={`flex-1 rounded-lg text-xs font-semibold transition ${
                  mode === 'live'
                    ? 'bg-indigo-600 text-white dark:bg-[#8c88ff] dark:text-[#13113a]'
                    : 'text-slate-600 dark:text-[#9090b0]'
                }`}
              >
                Live URL
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={buildingZip}
            onClick={handleDownloadApkProject}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 dark:bg-[#8c88ff] dark:text-[#13113a]"
          >
            <Download className="h-4 w-4" />
            {buildingZip ? 'Packaging ZIP...' : 'Download APK Project (.zip)'}
          </button>

          <button
            type="button"
            disabled={buildingHtml}
            onClick={handleDownloadOfflineHtml}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm font-semibold hover:bg-slate-200 disabled:opacity-50 dark:border-[#28284c] dark:bg-[#1e1e3b] dark:hover:bg-[#26264f]"
          >
            <FileCode2 className="h-4 w-4" />
            {buildingHtml ? 'Preparing...' : 'Download Offline HTML'}
          </button>
        </div>

        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-[#0f0f22] dark:text-[#9090b0]">
          <strong>Fastest way to compile the .apk:</strong> Upload the ZIP contents to a free GitHub repository, open the <strong>Actions</strong> tab, run <strong>Build Android APK</strong>, and download your compiled <code className="font-mono-num">app-debug.apk</code>—no Android Studio required. Or generate an APK directly from your live URL via{' '}
          <a
            href="https://www.pwabuilder.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 underline dark:text-[#8c88ff]"
          >
            PWABuilder
            <ExternalLink className="h-3 w-3" />
          </a>
          .
        </div>

        {currentUrl && (
          <div className="mt-2.5 flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={currentUrl}
              aria-label="Current app URL"
              className="font-mono-num h-10 grow rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-600 dark:border-[#28284c] dark:bg-[#0f0f22] dark:text-[#9090b0]"
            />
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-semibold hover:bg-slate-200 dark:border-[#28284c] dark:bg-[#1e1e3b]"
            >
              {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedUrl ? 'Copied' : 'Copy URL'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
