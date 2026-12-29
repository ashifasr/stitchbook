-- One garment unit. The compare-and-set transaction covers profiles, shop
-- records, wage links, audit history and permissions, including full restores.
CREATE TABLE stitchbook_workspace (
  unit_key TEXT PRIMARY KEY,
  generation BIGINT NOT NULL DEFAULT 1 CHECK (generation > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  document JSON NOT NULL CHECK (json_typeof(document) = 'object')
);
