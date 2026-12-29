package in.stitchbook.unit;

/** Only these destinations are allowed, including when starting from a pinned shortcut. */
enum Workspace {
    HOME("/", "My workspace", "Your assigned section", "Stitchbook", R.drawable.stitchbook),
    ORDERS("/orders", "Orders & Fabric", "Buyers, due dates and fabric", "Orders", R.drawable.orders),
    STITCHING("/stitching", "Stitching & Finishing", "Check models and update stages", "Stitching", R.drawable.stitching),
    PACKING("/packing", "Packing & Delivery", "Pack orders and confirm delivery", "Packing", R.drawable.packing),
    OWNER("/owner", "Owner", "Production, wages, stock and team", "Owner", R.drawable.owner),
    EMPLOYEES("/employees", "Employees", "Record daily work and pieces", "Daily work", R.drawable.employees);

    static final String ORIGIN = "https://stitchbook-unit.daringhyssop16.chatgpt.site";
    final String path, title, subtitle, shortName;
    final int icon;

    Workspace(String path, String title, String subtitle, String shortName, int icon) {
        this.path = path;
        this.title = title;
        this.subtitle = subtitle;
        this.shortName = shortName;
        this.icon = icon;
    }

    static Workspace fromShortcut(String value) {
        for (Workspace page : values()) {
            if (page != HOME && page.name().equals(value)) return page;
        }
        return null;
    }
}
