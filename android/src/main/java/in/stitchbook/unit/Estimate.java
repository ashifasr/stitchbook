package in.stitchbook.unit;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.util.Locale;

/** Match the web app's field limits. All monetary operations use exact decimal math. */
final class Estimate {
    private Estimate() {}

    static BigDecimal number(String value, int precision, String min, String max) {
        if (value == null || !value.matches("(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)"))
            throw new IllegalArgumentException("Enter a number");
        BigDecimal v = new BigDecimal(value);
        if (v.stripTrailingZeros().scale() > precision ||
                v.compareTo(new BigDecimal(min)) < 0 || v.compareTo(new BigDecimal(max)) > 0)
            throw new IllegalArgumentException("Check value or decimal places");
        return v;
    }

    static BigDecimal count(String pieces) {
        return number(pieces, 0, "1", "9999999");
    }

    static String wages(String pieces, String rate) {
        BigDecimal bill = count(pieces).multiply(number(rate, 2, "0.01", "999999"));
        NumberFormat currency = NumberFormat.getNumberInstance(new Locale("en", "IN"));
        currency.setMinimumFractionDigits(2);
        currency.setMaximumFractionDigits(2);
        return "₹" + currency.format(bill);
    }

    static BigDecimal[] fabric(String pieces, String per, String waste) {
        BigDecimal base = count(pieces).multiply(number(per, 3, "0.001", "9999"));
        BigDecimal extra = base.multiply(number(waste, 2, "0", "100")).movePointLeft(2);
        return new BigDecimal[] {base, extra, base.add(extra)};
    }

    static String metres(BigDecimal n) {
        return n.setScale(7, RoundingMode.UNNECESSARY).stripTrailingZeros().toPlainString() + " m";
    }
}
