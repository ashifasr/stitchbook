package in.stitchbook.unit;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

abstract class Screen extends Activity {
    static final int INK = 0xff162637, MUTED = 0xff596b7e, TEAL = 0xff006e64, PAPER = 0xfff5f7fa;
    static final int LINE = 0xffdde5ed, WHITE = Color.WHITE;
    static final int FULL = ViewGroup.LayoutParams.MATCH_PARENT, FIT = ViewGroup.LayoutParams.WRAP_CONTENT;
    LinearLayout body;

    int dp(int number) {
        return Math.round(number * getResources().getDisplayMetrics().density);
    }

    void setupScreen() {
        FrameLayout container = new FrameLayout(this) {
            @Override protected void onMeasure(int widthSpec, int heightSpec) {
                int width = Math.min(dp(620), MeasureSpec.getSize(widthSpec));
                super.onMeasure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), heightSpec);
            }
        };
        ScrollView scroll = new ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setFillViewport(true);
        body = column();
        body.setPadding(dp(18), dp(16), dp(18), dp(28));
        scroll.addView(body, new FrameLayout.LayoutParams(FULL, FIT));
        container.addView(scroll, new FrameLayout.LayoutParams(FULL, FULL));
        FrameLayout canvas = new FrameLayout(this);
        canvas.setBackgroundColor(PAPER);
        canvas.addView(container, new FrameLayout.LayoutParams(FULL, FULL, Gravity.CENTER_HORIZONTAL));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            canvas.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets margins = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                view.setPadding(margins.left, margins.top, margins.right, margins.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(canvas);
    }

    LinearLayout column() {
        LinearLayout view = new LinearLayout(this);
        view.setOrientation(LinearLayout.VERTICAL);
        return view;
    }

    LinearLayout row() {
        LinearLayout view = new LinearLayout(this);
        view.setOrientation(LinearLayout.HORIZONTAL);
        view.setGravity(Gravity.CENTER_VERTICAL);
        return view;
    }

    LinearLayout.LayoutParams spaced(int w, int h, int top) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(w, h);
        params.topMargin = dp(top);
        return params;
    }

    LinearLayout.LayoutParams flex() {
        return new LinearLayout.LayoutParams(0, FIT, 1);
    }

    void add(View v, int top) {
        body.addView(v, spaced(FULL, FIT, top));
    }

    TextView text(String title, float sp, int color, boolean medium) {
        TextView label = new TextView(this);
        label.setText(title);
        label.setTextColor(color);
        label.setTextSize(sp);
        label.setIncludeFontPadding(false);
        if (medium) label.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return label;
    }

    ImageView icon(int resId, int tint) {
        ImageView v = new ImageView(this);
        v.setImageResource(resId);
        if (tint != 0) v.setColorFilter(tint);
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return v;
    }

    GradientDrawable surface(int fill, int radius, int stroke) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(fill);
        shape.setCornerRadius(dp(radius));
        if (stroke != 0) shape.setStroke(dp(1), stroke);
        return shape;
    }

    void action(View view, int radius, int fill, int border, Runnable tap) {
        view.setFocusable(true);
        view.setBackground(new RippleDrawable(ColorStateList.valueOf(0x22008377),
                surface(fill, radius, border), surface(WHITE, radius, 0)));
        view.setOnClickListener(v -> tap.run());
    }

    TextView section(String title) {
        TextView heading = text(title, 18, INK, true);
        if (Build.VERSION.SDK_INT >= 28) heading.setAccessibilityHeading(true);
        return heading;
    }
}
