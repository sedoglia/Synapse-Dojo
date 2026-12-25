// Adds the WebView screen and the Play age signal to the Android project that Bubblewrap generates in android/ (docs/android.md §11).
//
// Bubblewrap rewrites the whole project at every `bubblewrap update`, so the additions live in
// scripts/android-webview/ and this script puts them back:
//
//   cd android; bubblewrap update --appVersionName=<version>; cd ..
//   npm run android:patch
//   cd android; bubblewrap build
//
// It can be run any number of times: what is already there is left alone. It stops with an error if the project
// that Bubblewrap generated no longer has the lines it expects (for example after a Bubblewrap upgrade).
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'scripts', 'android-webview');
const app = join(root, 'android', 'app');
const main = join(app, 'src', 'main');

const fail = (message) => {
  console.error(`patch-android: ${message}`);
  process.exit(1);
};

if (!existsSync(join(main, 'AndroidManifest.xml'))) {
  fail('android/app is missing: generate the project first (cd android; bubblewrap update --skipVersionUpgrade).');
}

const twa = JSON.parse(readFileSync(join(root, 'android', 'twa-manifest.json'), 'utf8'));
const javaDir = join(main, 'java', ...twa.packageId.split('.'));

const copy = (from, to) => {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  console.log(`  copied  ${to.slice(root.length + 1)}`);
};

/** Inserts `text` right before `anchor`, unless the file already contains `marker`. */
const insertBefore = (file, marker, anchor, text) => {
  const name = file.slice(root.length + 1);
  const content = readFileSync(file, 'utf8');
  if (content.includes(marker)) {
    console.log(`  ok      ${name}`);
    return;
  }
  const at = content.indexOf(anchor);
  if (at < 0) fail(`${name} has no "${anchor.trim()}": Bubblewrap's template has changed, update this script.`);
  writeFileSync(file, content.slice(0, at) + text + content.slice(at));
  console.log(`  patched ${name}`);
};

console.log('Adding the WebView screen to the Android project:');

// 1. The screen itself, the script it runs in the page, its theme and the rules for the code shrinker.
const activity = readFileSync(join(source, 'WebViewActivity.java'), 'utf8');
if (!activity.includes(`package ${twa.packageId};`)) {
  fail(`WebViewActivity.java is not in the package ${twa.packageId} of twa-manifest.json.`);
}
copy(join(source, 'WebViewActivity.java'), join(javaDir, 'WebViewActivity.java'));
if (!readFileSync(join(source, 'AgeSignal.java'), 'utf8').includes(`package ${twa.packageId};`)) {
  fail(`AgeSignal.java is not in the package ${twa.packageId} of twa-manifest.json.`);
}
copy(join(source, 'AgeSignal.java'), join(javaDir, 'AgeSignal.java'));
if (!readFileSync(join(source, 'LaunchWatchdog.java'), 'utf8').includes(`package ${twa.packageId};`)) {
  fail(`LaunchWatchdog.java is not in the package ${twa.packageId} of twa-manifest.json.`);
}
copy(join(source, 'LaunchWatchdog.java'), join(javaDir, 'LaunchWatchdog.java'));
copy(join(source, 'webview-bridge.js'), join(main, 'assets', 'webview-bridge.js'));
copy(join(source, 'proguard-webview.pro'), join(app, 'proguard-webview.pro'));
for (const dir of readdirSync(join(source, 'res'))) {
  for (const file of readdirSync(join(source, 'res', dir))) {
    copy(join(source, 'res', dir, file), join(main, 'res', dir, file));
  }
}

// 2. The launcher opens it, instead of a browser tab, when no browser can run the Trusted Web Activity.
insertBefore(
  join(javaDir, 'LauncherActivity.java'),
  'WebViewActivity.createLaunchIntent',
  '    @Override\n    protected Uri getLaunchingUrl()',
  `    @Override
    protected com.google.androidbrowserhelper.trusted.TwaLauncher.FallbackStrategy getFallbackStrategy() {
        return (context, twaBuilder, providerPackage, completionCallback) -> {
            context.startActivity(WebViewActivity.createLaunchIntent(context, twaBuilder.getUri()));
            if (completionCallback != null) completionCallback.run();
        };
    }

`,
);

// 2b. Before opening the site the launcher asks Google Play for the age signal (at most for a second), and passes
//     the page only whether the user is a minor or an adult (docs/android.md §12.6). The base class calls
//     shouldLaunchImmediately() only when it is really about to open the site, so the request starts there.
insertBefore(
  join(javaDir, 'LauncherActivity.java'),
  'AgeSignal.fetch',
  '    @Override\n    protected Uri getLaunchingUrl()',
  `    @Override
    protected boolean shouldLaunchImmediately() {
        AgeSignal.fetch(this, this::launchTwa);
        return false;
    }

`,
);
insertBefore(
  join(javaDir, 'LauncherActivity.java'),
  'AgeSignal.addTo',
  '        return uri;\n    }',
  '        uri = AgeSignal.addTo(uri);\n\n',
);

// 2c. A launch that gets no answer from the browser is tried again, then opened in an ordinary tab (docs/android.md §12.7).
insertBefore(
  join(javaDir, 'LauncherActivity.java'),
  'LaunchWatchdog',
  '    @Override\n    protected Uri getLaunchingUrl()',
  `    private final LaunchWatchdog mWatchdog = new LaunchWatchdog(this, this::launchTwa);

    @Override
    protected com.google.androidbrowserhelper.trusted.TwaLauncher createTwaLauncher() {
        com.google.androidbrowserhelper.trusted.TwaLauncher launcher = super.createTwaLauncher();
        mWatchdog.watch(launcher);
        return launcher;
    }

    @Override
    protected void launchTwa() {
        // Play's answer can arrive after the screen was drawn again (a rotation): the new one launches by itself.
        if (isDestroyed()) return;
        super.launchTwa();
        mWatchdog.started(getLaunchingUrl());
    }

    @Override
    protected void onStart() {
        super.onStart();
        mWatchdog.setVisible(true);
    }

    @Override
    protected void onStop() {
        mWatchdog.setVisible(false);
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        mWatchdog.stop();
        super.onDestroy();
    }

`,
);

// 3. The manifest declares it, with the permissions a WebView needs: the network, and vibration for the haptic
//    feedback that the browser gives without asking.
const manifest = join(main, 'AndroidManifest.xml');
for (const permission of ['android.permission.INTERNET', 'android.permission.VIBRATE']) {
  insertBefore(manifest, `"${permission}"`, '    <application', `    <uses-permission android:name="${permission}" />\n\n`);
}
insertBefore(
  manifest,
  'android:name=".WebViewActivity"',
  '        <provider',
  `        <activity android:name=".WebViewActivity"
            android:theme="@style/SynapseWebView"
            android:exported="false"
            android:windowSoftInputMode="adjustResize"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboard|keyboardHidden|navigation" />

`,
);

// 4. Files shared from the page (the share card) are handed to other apps from this folder of the cache.
insertBefore(
  join(main, 'res', 'xml', 'filepaths.xml'),
  'name="shared"',
  '</paths>',
  '    <cache-path path="shared/" name="shared" />\n',
);

// 5. The code shrinker keeps the methods that the page calls by name.
insertBefore(
  join(app, 'build.gradle'),
  'proguard-webview.pro',
  '            minifyEnabled true',
  "            proguardFiles 'proguard-webview.pro'\n",
);

// 6. The library that lets the page use its own dark theme on Android 10-12.
insertBefore(
  join(app, 'build.gradle'),
  'androidx.webkit:webkit',
  "implementation 'com.google.androidbrowserhelper:androidbrowserhelper",
  "implementation 'androidx.webkit:webkit:1.8.0'\n        ",
);

// 7. Google Play's age signals library, used by AgeSignal.java.
insertBefore(
  join(app, 'build.gradle'),
  'com.google.android.play:age-signals',
  "implementation 'com.google.androidbrowserhelper:androidbrowserhelper",
  "implementation 'com.google.android.play:age-signals:0.0.6'\n        ",
);

console.log('Done. Now build: cd android; bubblewrap build');
