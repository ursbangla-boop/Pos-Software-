import JSZip from 'jszip';

export interface ApkBuildConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  mode: 'offline' | 'live';
  liveUrl: string;
}

export function sanitizePackageId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '');
  const parts = cleaned.split('.').filter(Boolean);
  if (parts.length < 2) return 'com.dokanpos.app';
  return parts
    .map((p) => (/^[a-z]/.test(p) ? p : `app${p}`))
    .join('.');
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function fetchOfflinePosHtml(appName: string): Promise<string> {
  try {
    const res = await fetch('/assets/aistudio/URS_Plus_2e178a92.html');
    if (res.ok) {
      const html = await res.text();
      return html.replace(/<title>.*?<\/title>/i, `<title>${escapeXml(appName)}</title>`);
    }
  } catch {
    // fallback below
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeXml(appName)}</title></head><body style="font-family:sans-serif;padding:24px;background:#0f0f23;color:#fff"><h2>${escapeXml(appName)}</h2><p>Open the live POS URL or rebuild from the web app.</p></body></html>`;
}

async function fetchIconBytes(path: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

export async function downloadStandaloneOfflineHtml(appName: string): Promise<void> {
  const html = await fetchOfflinePosHtml(appName);
  const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
  triggerDownload(blob, `${slugify(appName)}-offline.html`);
}

export async function generateAndroidApkProjectZip(cfg: ApkBuildConfig): Promise<void> {
  const zip = new JSZip();
  const pkg = sanitizePackageId(cfg.packageId);
  const pkgPath = pkg.replace(/\./g, '/');
  const safeName = escapeXml(cfg.appName.trim() || 'Dokan POS');
  const startUrl =
    cfg.mode === 'offline'
      ? 'file:///android_asset/www/index.html'
      : cfg.liveUrl.trim() || 'https://example.com';

  // Root Gradle files
  zip.file(
    'settings.gradle',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${safeName.replace(/"/g, '')}"
include ':app'
`,
  );

  zip.file(
    'build.gradle',
    `plugins {
    id 'com.android.application' version '8.5.2' apply false
}
`,
  );

  zip.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
`,
  );

  // App module build.gradle
  zip.file(
    'app/build.gradle',
    `plugins {
    id 'com.android.application'
}

android {
    namespace '${pkg}'
    compileSdk 34

    defaultConfig {
        applicationId "${pkg}"
        minSdk 24
        targetSdk 34
        versionCode ${Math.max(1, Math.floor(cfg.versionCode))}
        versionName "${cfg.versionName.replace(/"/g, '') || '1.0.0'}"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
}

dependencies {
    implementation 'androidx.appcompat:appcompat:1.7.0'
    implementation 'androidx.webkit:webkit:1.11.0'
}
`,
  );

  zip.file('app/proguard-rules.pro', `# Keep WebView JS interfaces\n`);

  // AndroidManifest.xml
  zip.file(
    'app/src/main/AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher"
        android:supportsRtl="true"
        android:usesCleartextTraffic="true"
        android:theme="@style/Theme.DokanPOS">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  );

  // Strings and theme XML
  zip.file(
    'app/src/main/res/values/strings.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${safeName}</string>
</resources>
`,
  );

  zip.file(
    'app/src/main/res/values/styles.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.DokanPOS" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="android:statusBarColor">#0f0f23</item>
        <item name="android:navigationBarColor">#0f0f23</item>
    </style>
</resources>
`,
  );

  // MainActivity.java with offline localStorage, RawBT intent, WhatsApp/Messenger external URLs, and Back button
  zip.file(
    `app/src/main/java/${pkgPath}/MainActivity.java`,
    `package ${pkg};

import android.annotation.SuppressLint;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {
    private WebView webView;
    private static final String START_URL = "${startUrl.replace(/"/g, '\\"')}";

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setBuiltInZoomControls(false);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    String host = uri.getHost() != null ? uri.getHost() : "";
                    if (host.contains("wa.me") || host.contains("whatsapp.com") || host.contains("m.me") || host.contains("messenger.com")) {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                        return true;
                    }
                    return false;
                }
                if ("intent".equals(scheme) || "tel".equals(scheme) || "mailto".equals(scheme)) {
                    try {
                        Intent intent = "intent".equals(scheme)
                            ? Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                            : new Intent(Intent.ACTION_VIEW, uri);
                        startActivity(intent);
                    } catch (Exception ignored) {}
                    return true;
                }
                return false;
            }
        });

        webView.loadUrl(START_URL);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    finish();
                }
            }
        });
    }
}
`,
  );

  // Offline POS asset
  const html = await fetchOfflinePosHtml(cfg.appName);
  zip.file('app/src/main/assets/www/index.html', html);

  // Icons
  const icon192 = await fetchIconBytes('/pwa-192x192.png');
  const icon512 = await fetchIconBytes('/pwa-512x512.png');
  if (icon192) {
    zip.file('app/src/main/res/mipmap-xxhdpi/ic_launcher.png', icon192);
    zip.file('app/src/main/res/mipmap-xhdpi/ic_launcher.png', icon192);
  }
  if (icon512) {
    zip.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', icon512);
  }

  // GitHub Actions workflow so anyone can build a real signed APK in the cloud without Android Studio
  zip.file(
    '.github/workflows/build-apk.yml',
    `name: Build Android APK

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'
      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'
      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon
      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${slugify(cfg.appName)}-apk
          path: app/build/outputs/apk/debug/*.apk
`,
  );

  zip.file(
    'README_APK_BUILD.txt',
    `${safeName} - Android APK Project
======================================

How to get the installable .apk file:

METHOD 1 (Zero Android Studio - Free Cloud Build via GitHub):
1. Create a free repository on github.com and upload all files from this ZIP.
2. Open the "Actions" tab in your GitHub repository.
3. Click "Build Android APK" -> "Run workflow".
4. Download the compiled "${slugify(cfg.appName)}-apk" (.apk) artifact!

METHOD 2 (Android Studio on PC / Mac):
1. Extract this ZIP and open the folder in Android Studio.
2. Wait for Gradle sync to finish.
3. Click Build -> Build Bundle(s) / APK(s) -> Build APK(s).
4. Copy app/build/outputs/apk/debug/app-debug.apk to your Android phone and install.

Note: Your POS app works 100% offline inside the APK via assets/www/index.html,
including WhatsApp invoice sharing and RawBT Bluetooth printer intents.
`,
  );

  const blob = await zip.generateAsync({type: 'blob'});
  triggerDownload(blob, `${slugify(cfg.appName)}-android-apk-project.zip`);
}

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'dokan-pos'
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
