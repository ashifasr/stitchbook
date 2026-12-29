package in.stitchbook.unit;

import android.os.Bundle;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.math.BigDecimal;

public final class CalculatorActivity extends Screen implements TextWatcher {
    private boolean wages;
    private EditText qty, per, waste;
    private TextView result, explanation, error;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setupScreen();
        wages = getIntent().getBooleanExtra("wages", false);
        LinearLayout back = row();
        back.addView(icon(R.drawable.i_back, TEAL), dp(23), dp(23));
        back.setPadding(dp(5), 0, dp(12), 0);
        back.setMinimumHeight(dp(48));
        TextView home = text("Stitchbook", 17, TEAL, true);
        home.setPadding(dp(7), 0, 0, 0);
        back.addView(home);
        action(back, 12, PAPER, 0, this::finish);
        body.addView(back, FIT, FIT);

        add(text(wages ? "Wage calculator" : "Fabric calculator", 26, INK, true), 19);
        add(text("Quick estimate only. This does not change any saved records.", 15, MUTED, false), 8);
        qty = field(101, "Number of pieces", "e.g. 100", false);
        per = field(102, wages ? "Rate per piece (₹)" : "Metres per piece", wages ? "e.g. 12.50" : "e.g. 1.5", true);
        if (!wages) {
            waste = field(103, "Wastage (%)", "0 to 100", true);
            waste.setText("5");
        }
        (wages ? per : waste).setImeOptions(EditorInfo.IME_ACTION_DONE);
        error = text("", 14, 0xffad2c27, true);
        error.setVisibility(View.GONE);
        add(error, 10);
        LinearLayout answer = column();
        answer.setBackground(surface(0xffdff4ef, 17, 0));
        answer.setPadding(dp(18), dp(18), dp(18), dp(18));
        answer.addView(text(wages ? "Total wage" : "Fabric to order", 15, TEAL, true));
        result = text("—", 26, 0xff064e46, true);
        result.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        explanation = text("", 14, 0xff245f58, false);
        answer.addView(result, spaced(FULL, FIT, 6));
        answer.addView(explanation, spaced(FULL, FIT, 8));
        add(answer, 22);
        TextView clear = text("Clear estimate", 16, TEAL, true);
        clear.setGravity(Gravity.CENTER);
        clear.setMinimumHeight(dp(52));
        action(clear, 14, WHITE, LINE, () -> {
            qty.setText(""); per.setText("");
            if (!wages) waste.setText("5");
            qty.requestFocus();
        });
        add(clear, 16);
        qty.addTextChangedListener(this);
        per.addTextChangedListener(this);
        if (!wages) waste.addTextChangedListener(this);
        recalculate();
    }

    private EditText field(int id, String title, String hint, boolean decimals) {
        TextView label = text(title, 15, INK, true);
        label.setLabelFor(id);
        add(label, 19);
        EditText input = new EditText(this);
        input.setId(id);
        input.setHint(hint);
        input.setHintTextColor(0xff68778a);
        input.setTextColor(INK);
        input.setTextSize(18);
        input.setSingleLine(true);
        input.setMinHeight(dp(54));
        input.setInputType(InputType.TYPE_CLASS_NUMBER | (decimals ? InputType.TYPE_NUMBER_FLAG_DECIMAL : 0));
        input.setFilters(new InputFilter[]{new InputFilter.LengthFilter(15)});
        input.setImeOptions(EditorInfo.IME_ACTION_NEXT);
        input.setPadding(dp(14), dp(10), dp(14), dp(10));
        input.setBackground(surface(WHITE, 12, LINE));
        input.setOnFocusChangeListener((v, focused) ->
                v.setBackground(surface(WHITE, 12, focused ? TEAL : LINE)));
        add(input, 7);
        return input;
    }

    @Override protected void onRestoreInstanceState(Bundle state) {
        super.onRestoreInstanceState(state);
        recalculate();
    }

    private void recalculate() {
        error.setVisibility(View.GONE);
        String n = qty.getText().toString(), unit = per.getText().toString();
        String percent = wages ? "0" : waste.getText().toString();
        result.setText("—");
        explanation.setText("Enter all values to see the total.");
        if (n.isEmpty() || unit.isEmpty() || percent.isEmpty()) return;
        try {
            if (wages) {
                result.setText(Estimate.wages(n, unit));
                explanation.setText(n + " pieces × ₹" + unit);
            } else {
                BigDecimal[] totals = Estimate.fabric(n, unit, percent);
                result.setText(Estimate.metres(totals[2]));
                explanation.setText("Base " + Estimate.metres(totals[0]) + "   •   Wastage " + Estimate.metres(totals[1]));
            }
        } catch (IllegalArgumentException bad) {
            error.setText(wages ? "Use whole pieces and a positive rate with up to two decimals."
                    : "Use whole pieces, positive metres and wastage between 0 and 100%.");
            error.setVisibility(View.VISIBLE);
            explanation.setText("Check the numbers above.");
        }
    }

    @Override public void afterTextChanged(Editable text) { recalculate(); }
    @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
    @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
}
