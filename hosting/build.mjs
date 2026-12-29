import { build } from "esbuild";
import { readdir, readFile, cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const sql = (await Promise.all((await readdir("../drizzle")).filter(f=>f.endsWith(".sql")).sort()
  .map(f=>readFile("../drizzle/"+f,"utf8")))).join("\n");
const modules = path.resolve("node_modules");
const common = {
  bundle:true, format:"esm", nodePaths:[modules], logLevel:"warning", legalComments:"none",
  alias:Object.fromEntries(["react","react-dom","lucide-react","zod"].map(x=>[x,path.join(modules,x)])),
  define:{"process.env.NODE_ENV":'"production"'}
};
for(const dir of ["compiled","site"]) await rm(dir,{recursive:true,force:true});
await cp("../public","site",{recursive:true});
await cp("../app/globals.css","site/style.css");
await cp("signin.css","site/signin.css");
const result=await build({
  ...common,entryPoints:["client.jsx"],outdir:"site",entryNames:"app-[hash]",metafile:true,
  platform:"browser",jsx:"automatic",minify:true,target:["es2020","safari15"],
  define:{...common.define,"process.env.NEXT_PUBLIC_STITCHBOOK_HOST":'"netlify"'}
});
const script = path.basename(Object.keys(result.metafile.outputs).find(f=>f.endsWith(".js")));
for(const [key,name] of Object.entries({"":"Garment production",orders:"Orders &amp; Fabric",stitching:"Stitching &amp; Finishing",packing:"Packing &amp; Delivery",owner:"Owner",employees:"Employees"})){
  const dir=path.join("site",key);
  await mkdir(dir,{recursive:true});
  await writeFile(path.join(dir,"index.html"),`<!doctype html>
<html lang="en-IN"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ffffff"><title>${name} | Stitchbook</title>
<link rel="icon" href="/${key||"favicon"}.svg">
${key?`<link rel="manifest" href="/${key}.webmanifest"><link rel="apple-touch-icon" href="/${key}-192.png">`:""}
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/signin.css">
<script type="module" src="/${script}"></script></head>
<body><div id="app"><main class="offline"><img alt="" src="/favicon.svg" width="48" height="48"><h1>Stitchbook</h1>
<p role="status">Opening your workspace…</p><noscript>Enable JavaScript to use Stitchbook.</noscript></main></div></body></html>`);
}
await build({
  ...common, entryPoints:["server.mjs"],outfile:"compiled/server.mjs",platform:"node",target:"node24",
  alias:{...common.alias,"cloudflare:workers":path.resolve("runtime.mjs"),"next/headers":path.resolve("runtime.mjs")},
  define:{...common.define,__SCHEMA_SQL__:JSON.stringify(sql)}
});
console.log("Built six Stitchbook pages and the server API.");
