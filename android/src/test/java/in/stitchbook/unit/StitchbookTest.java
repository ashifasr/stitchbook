package in.stitchbook.unit;

import org.junit.Test;
import static org.junit.Assert.*;
import java.math.BigDecimal;

public final class StitchbookTest {
    @Test public void wagesAreExact() {
        assertEquals("₹212.50", Estimate.wages("17", "12.50"));
        assertEquals("₹0.21", Estimate.wages("3", "0.07"));
        assertEquals("₹750.00", Estimate.wages("50", "15"));
    }

    @Test public void fabricShowsWasteAndTotal() {
        BigDecimal[] f = Estimate.fabric("140", "1.25", "5");
        assertEquals("175 m", Estimate.metres(f[0]));
        assertEquals("8.75 m", Estimate.metres(f[1]));
        assertEquals("183.75 m", Estimate.metres(f[2]));
        assertEquals("3.3825 m", Estimate.metres(Estimate.fabric("3", "1.1", "2.5")[2]));
    }

    @Test public void invalidNumbersAreRejected() {
        for (String n : new String[]{"0", "0.5", "1E9", "10000000", "-4", "", "."})
            assertThrows(IllegalArgumentException.class, () -> Estimate.count(n));
        assertThrows(IllegalArgumentException.class, () -> Estimate.wages("12", "1.234"));
        assertThrows(IllegalArgumentException.class, () -> Estimate.fabric("3","1.21","120"));
    }

    @Test public void launchTargetsAreFixed() {
        assertEquals("https://stitchbook-unit.daringhyssop16.chatgpt.site", Workspace.ORIGIN);
        assertEquals(6, Workspace.values().length);
        String[] paths = {"/","/orders","/stitching","/packing","/owner","/employees"};
        for (int i=0; i<paths.length; ++i) {
            Workspace workspace = Workspace.values()[i];
            assertEquals(paths[i], workspace.path);
            if (i != 0) assertSame(workspace, Workspace.fromShortcut(workspace.name()));
        }
        for (String bad : new String[]{"HOME","https://example.test","//example.test","",null})
            assertNull(Workspace.fromShortcut(bad));
    }
}
