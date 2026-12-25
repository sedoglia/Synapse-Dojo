package com.synapsedojo.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.browser.customtabs.CustomTabsIntent;

import com.google.androidbrowserhelper.trusted.TwaLauncher;

/**
 * Keeps the app from staying on its logo for ever. To open the site the launcher connects to the browser's service, but
 * the library sets no limit to that wait and says nothing if the browser goes away meanwhile (for instance while it is
 * being updated). Here a launch without an answer is dropped and tried once more; if that gets no answer either, the
 * site opens in an ordinary tab of the same browser, which needs no service and has the same saved progress.
 * See docs/android.md §12.7.
 */
final class LaunchWatchdog {
    private static final String TAG = "LaunchWatchdog";

    /** How long the first launch may take, and how long the second one. */
    private static final long FIRST_MS = 5000;
    private static final long SECOND_MS = 7000;

    private final Activity mActivity;
    private final Runnable mRetry;
    private final Handler mHandler = new Handler(Looper.getMainLooper());
    private final Runnable mCheck = this::check;

    private TwaLauncher mLauncher;
    private Uri mUrl;
    private boolean mRetried;
    private boolean mVisible;
    private boolean mOverdue;

    LaunchWatchdog(Activity activity, Runnable retry) {
        mActivity = activity;
        mRetry = retry;
    }

    /** The launcher just created for the launch in progress. */
    void watch(TwaLauncher launcher) {
        mLauncher = launcher;
    }

    /** A launch has begun: nothing to watch if it has already ended, with the site or with the WebView screen. */
    void started(Uri url) {
        if (mActivity.isFinishing()) return;
        mUrl = url;
        mHandler.removeCallbacks(mCheck);
        mHandler.postDelayed(mCheck, mRetried ? SECOND_MS : FIRST_MS);
    }

    /** Nothing is opened over another app: a check that falls due while the logo is hidden waits for its return. */
    void setVisible(boolean visible) {
        mVisible = visible;
        if (visible && mOverdue) check();
    }

    void stop() {
        mHandler.removeCallbacks(mCheck);
        mOverdue = false;
        mLauncher = null;
    }

    private void check() {
        // A launch that succeeded has finished the activity.
        if (mActivity.isFinishing() || mActivity.isDestroyed() || mLauncher == null) return;
        mOverdue = !mVisible;
        if (mOverdue) return;
        // A dropped launcher ignores a late answer, so the site can't open twice.
        String browser = mLauncher.getProviderPackage();
        mLauncher.destroy();
        mLauncher = null;
        if (!mRetried) {
            Log.w(TAG, "No answer from " + browser + ": trying again.");
            mRetried = true;
            mRetry.run();
            return;
        }
        Log.w(TAG, "Still no answer from " + browser + ": opening an ordinary tab.");
        CustomTabsIntent tab = new CustomTabsIntent.Builder().build();
        tab.intent.setPackage(browser);
        try {
            tab.launchUrl(mActivity, mUrl);
        } catch (ActivityNotFoundException error) {
            // The browser is gone, or being replaced right now: closing beats a logo that never goes away.
            Log.w(TAG, error);
        }
        mActivity.finish();
    }
}
