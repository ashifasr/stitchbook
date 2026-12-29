package in.stitchbook.unit;

import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

public final class MainActivity extends Screen {
    private static final String EXTRA = "workspace";
    private static final String SHORTCUT = "in.stitchbook.unit.OPEN";
    private BrowserSession browser;
    private TextView status;
    private boolean monitoring;
    private ConnectivityManager connections;

    private final ConnectivityManager.NetworkCallback listener = new ConnectivityManager.NetworkCallback() {
        @Override public void onLost(Network n) { runOnUiThread(() -> showStatus()); }
        @Override public void onAvailable(Network n) { runOnUiThread(() -> showStatus()); }
        @Override public void onCapabilitiesChanged(Network n, NetworkCapabilities caps) {
            runOnUiThread(() -> showStatus());
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setupScreen();
        browser = new BrowserSession(this);
        connections = getSystemService(ConnectivityManager.class);
        topBar();
        startCard();
        add(section("Workspaces"), 23);
        ShortcutManager manager = getSystemService(ShortcutManager.class);
        boolean pinnable = manager != null && manager.isRequestPinShortcutSupported();
        for (Workspace item : Workspace.values()) {
            if (item != Workspace.HOME) workspaceCard(item, pinnable);
        }
        if (pinnable) add(text("Tap a pin to add a workspace to your home screen.", 13, MUTED, false), 10);
        add(section("Quick estimates"), 22);
        LinearLayout tools = row();
        tools.addView(tool("Fabric", R.drawable.i_fabric, false), flex());
        tools.addView(new View(this), dp(10), 1);
        tools.addView(tool("Wages", R.drawable.i_wages, true), flex());
        add(tools, 12);
        add(text("Calculators work offline. Estimates are not saved.", 13, MUTED, false), 10);
        if (state == null) handleShortcut(getIntent());
    }

    private void topBar() {
        LinearLayout top = row();
        ImageView logo = icon(R.drawable.stitchbook, 0);
        logo.setBackground(surface(0xff00796e, 11, 0));
        top.addView(logo, dp(39), dp(39));
        TextView title = text("Stitchbook", 23, INK, true);
        title.setLetterSpacing(-0.045f);
        title.setPadding(dp(10), 0, 0, 0);
        top.addView(title, flex());
        status = text("", 12, TEAL, true);
        status.setPadding(dp(10), dp(6), dp(10), dp(6));
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        top.addView(status);
        add(top, 0);
        showStatus();
    }

    private void startCard() {
        LinearLayout panel = row();
        panel.setPadding(dp(18), dp(20), dp(16), dp(20));
        action(panel, 18, TEAL, 0, () -> open(Workspace.HOME));
        panel.setContentDescription("Open my workspace. Use my Stitchbook account.");
        LinearLayout copy = column();
        TextView h = text("Open my workspace", 20, WHITE, true);
        h.setLetterSpacing(-0.02f);
        copy.addView(h);
        copy.addView(text("Use your Stitchbook account", 14, 0xffc7f4ed, false), spaced(FULL, FIT, 5));
        panel.addView(copy, flex());
        ImageView arrow = icon(R.drawable.i_arrow, WHITE);
        arrow.setBackground(surface(0x25ffffff, 22, 0));
        arrow.setPadding(dp(8), dp(8), dp(8), dp(8));
        panel.addView(arrow, dp(38), dp(38));
        add(panel, 20);
    }

    private void workspaceCard(Workspace item, boolean pinnable) {
        LinearLayout panel = row();
        panel.setBackground(surface(WHITE, 15, LINE));
        panel.setPadding(dp(1), dp(1), dp(1), dp(1));
        LinearLayout openButton = row();
        openButton.setMinimumHeight(dp(70));
        openButton.setContentDescription("Open " + item.title + ". " + item.subtitle);
        action(openButton, 14, WHITE, 0, () -> open(item));
        openButton.setPadding(dp(13), dp(12), dp(3), dp(12));
        openButton.addView(icon(item.icon, 0), dp(42), dp(42));
        LinearLayout copy = column();
        copy.setPadding(dp(12), 0, 0, 0);
        TextView title = text(item.title, 16, INK, true);
        title.setLetterSpacing(-0.018f);
        copy.addView(title);
        copy.addView(text(item.subtitle, 13, MUTED, false), spaced(FULL, FIT, 4));
        openButton.addView(copy, flex());
        if (!pinnable) openButton.addView(icon(R.drawable.i_right, MUTED), dp(28), dp(22));
        panel.addView(openButton, flex());
        if (pinnable) {
            ImageView pin = icon(R.drawable.i_pin, MUTED);
            pin.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
            pin.setContentDescription("Pin " + item.title + " to home screen");
            pin.setTooltipText("Add to home screen");
            pin.setPadding(dp(14), dp(14), dp(14), dp(14));
            action(pin, 24, WHITE, 0, () -> pin(item));
            panel.addView(pin, dp(50), dp(50));
        }
        add(panel, 10);
    }

    private View tool(String title, int id, boolean wages) {
        LinearLayout b = row();
        b.setGravity(Gravity.CENTER);
        b.setMinimumHeight(dp(54));
        action(b, 14, WHITE, LINE, () -> startActivity(new Intent(this, CalculatorActivity.class)
                .putExtra("wages", wages)));
        b.addView(icon(id, TEAL), dp(22), dp(22));
        TextView label = text(title, 16, TEAL, true);
        label.setPadding(dp(9), 0, 0, 0);
        b.addView(label);
        return b;
    }

    private void pin(Workspace item) {
        Intent intent = new Intent(this, MainActivity.class)
                .setAction(SHORTCUT).putExtra(EXTRA, item.name())
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        ShortcutInfo shortcut = new ShortcutInfo.Builder(this, "area-" + item.name())
                .setShortLabel(item.shortName).setLongLabel(item.title)
                .setIcon(Icon.createWithResource(this, item.icon)).setIntent(intent).build();
        try {
            ShortcutManager sm = getSystemService(ShortcutManager.class);
            if (sm != null && sm.requestPinShortcut(shortcut, null)) return;
        } catch (IllegalStateException | SecurityException ignored) {}
        Toast.makeText(this, "Could not add the shortcut. Open it here instead.", Toast.LENGTH_LONG).show();
    }

    private boolean online() {
        if (connections == null) return true;
        NetworkCapabilities caps = connections.getNetworkCapabilities(connections.getActiveNetwork());
        return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void showStatus() {
        boolean online = online();
        status.setText(online ? "●  Online" : "●  Offline");
        status.setTextColor(online ? TEAL : 0xff884505);
        status.setBackground(surface(online ? 0xffdef4ed : 0xffffefd7, 18, 0));
    }

    private void open(Workspace item) {
        showStatus();
        if (!online()) {
            new AlertDialog.Builder(this)
                .setTitle("You’re offline")
                .setMessage("Connect to the internet to open your records. You can still use the calculators below.")
                .setNegativeButton("Close", null)
                .setPositiveButton("Try again", (dialog, which) -> open(item)).show();
        } else {
            browser.open(item);
        }
    }

    private void handleShortcut(Intent intent) {
        if (!SHORTCUT.equals(intent.getAction())) return;
        Workspace page = Workspace.fromShortcut(intent.getStringExtra(EXTRA));
        setIntent(new Intent(this, MainActivity.class));
        if (page != null) open(page);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleShortcut(intent);
    }

    @Override protected void onStart() {
        super.onStart();
        showStatus();
        if (connections != null) {
            connections.registerDefaultNetworkCallback(listener);
            monitoring = true;
        }
        browser.connect();
    }

    @Override protected void onStop() {
        if (monitoring) {
            connections.unregisterNetworkCallback(listener);
            monitoring = false;
        }
        browser.cancelPending();
        super.onStop();
    }

    @Override protected void onDestroy() {
        browser.close();
        super.onDestroy();
    }
}
