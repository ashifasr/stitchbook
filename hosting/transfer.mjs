// Run only after checking the exact production domain in the target Netlify team.
// Consume one JSON message over standard input. Never log the input or the response body.
import {createInterface} from "node:readline";
import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {stage} from "./compiled/server.mjs";

async function transfer({url,secret,action,rows,previous}){
  const target=new URL(url);
  if(!/^https:\/\/[a-z0-9-]+\.netlify\.app$/.test(url)||target.origin!==url||target.hostname.includes("--"))throw Error("Check the Netlify production address.");
  if(!/^[a-f0-9]{64}$/.test(secret)||!["stage","activate"].includes(action))throw Error("Invalid migration request.");
  const copy=stage(rows);
  copy.ready=action==="activate";
  const expected=createHash("sha256").update(JSON.stringify(copy)).digest("hex");
  const counts=Object.fromEntries(Object.entries(rows).map(([table,list])=>[table,list.length]));
  const response=await fetch(new URL("/api/transfer",target),{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(28000),
    headers:{"content-type":"application/json","x-stitchbook-transfer":secret},
    body:JSON.stringify({action,rows,previous})
  });
  if(!response.ok)throw Error("Transfer returned HTTP "+response.status);
  const result=await response.json();
  if(!result.verified||result.ready!==copy.ready||!isDeepStrictEqual(result.counts,counts)||
    result.checksum!==expected||result.revision!==rows.books[0].revision)throw Error("Readback failed");
  return {verified:true,ready:copy.ready,counts,revision:result.revision,checksum:expected};
}

try{
  let sent=false;
  for await(const line of createInterface({input:process.stdin})){
    const output=await transfer(JSON.parse(line));
    process.stdout.write(JSON.stringify(output)+"\n");sent=true;
    break;
  }
  if(!sent)throw Error("Empty input");
}catch(e){
  console.error(/^Transfer returned HTTP \d+$/.test(e.message)?e.message:"Could not verify transfer. Keep the current shop active and check the destination.");
  process.exitCode=1;
}finally{
  process.stdin.destroy();
}
