import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import "./sites-env.mjs";

// Share the development server's D1 binding and use Wrangler's local migration
// ledger so rerunning setup preserves existing records.
const compiledConfig = "dist/server/wrangler.json";
let config;
try {
  config = JSON.parse(readFileSync(compiledConfig, "utf8"));
} catch {
  throw new Error("Run npm run build before setting up the local database.");
}
const binding = config.d1_databases?.find((item) => item.binding === "DB");
if (!binding) throw new Error("The built Worker needs the DB binding.");
const db = {
  binding: "DB",
  database_name: binding.database_name,
  database_id: binding.database_id,
  migrations_dir: "../drizzle"
};
const file = ".wrangler/stitchbook.local.json";
mkdirSync(".wrangler", {recursive:true});
writeFileSync(file, JSON.stringify({name:"stitchbook-local",compatibility_date:"2026-05-15",d1_databases:[db]},null,2));
const result = spawnSync(process.execPath, [
  "./node_modules/wrangler/bin/wrangler.js","d1","migrations","apply","DB",
  "--local","--config",file,"--persist-to",".wrangler/state"
], {stdio:["ignore","inherit","inherit"]});
if (result.error) throw result.error;
process.exitCode=result.status ?? 1;
