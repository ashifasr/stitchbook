package in.stitchbook.unit;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;
import java.util.Collections;

/** Keep sign-in, cookies and file downloads with the browser. Never inspect the session. */
final class BrowserSession extends CustomTabsServiceConnection {
    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable timeout = () -> launch(null);
    private boolean bound;
    private CustomTabsSession session;
    private Uri pending;

    BrowserSession(Activity host) {
        activity = host;
    }

    void connect() {
        if (bound) return;
        try {
            String provider = CustomTabsClient.getPackageName(activity,
                    Collections.singletonList("com.android.chrome"));
            if (provider != null)
                bound = CustomTabsClient.bindCustomTabsService(activity, provider, this);
        } catch (SecurityException | IllegalArgumentException ignored) {
            bound = false;
        }
    }

    void open(Workspace workspace) {
        if (pending != null) return;
        pending = Uri.parse(Workspace.ORIGIN + workspace.path);
        connect();
        if (session != null || !bound) launch(session);
        else main.postDelayed(timeout, 1000);
    }

    @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        client.warmup(0L);
        session = client.newSession(null);
        launch(session);
    }
    @Override public void onServiceDisconnected(ComponentName name) {
        session = null;
        launch(null);
    }

    private void launch(CustomTabsSession active) {
        main.removeCallbacks(timeout);
        Uri target = pending;
        pending = null;
        if (target == null || activity.isFinishing() || activity.isDestroyed()) return;
        if (active != null) {
            try {
                new TrustedWebActivityIntentBuilder(target)
                    .setToolbarColor(0xffffffff)
                    .setNavigationBarColor(Screen.PAPER)
                    .build(active).launchTrustedWebActivity(activity);
                return;
            } catch (ActivityNotFoundException | IllegalArgumentException | SecurityException ignored) {
                // A browser upgrade can invalidate a bound session.
            }
        }
        try {
            new CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(activity, target);
        } catch (ActivityNotFoundException | SecurityException ignored) {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, target));
            } catch (ActivityNotFoundException | SecurityException error) {
                Toast.makeText(activity, "Install a web browser to open Stitchbook.", Toast.LENGTH_LONG).show();
            }
        }
    }

    void cancelPending() {
        main.removeCallbacks(timeout);
        pending = null;
    }

    void close() {
        cancelPending();
        if (bound) activity.unbindService(this);
        bound = false;
        session = null;
    }
}
