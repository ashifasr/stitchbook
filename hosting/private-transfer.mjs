import {createHash} from "node:crypto";
import {compactDecrypt,generateKeyPair,exportJWK,importJWK} from "jose";
import {isDeepStrictEqual} from "node:util";
import {stage,storageKey} from "./compiled/server.mjs";

export const operatorTag="3c5e5c1d9af7d0b55714450f46943a80a0a917a48bd906d2ff15ffe16a701219";
const hash=data=>createHash("sha256").update(JSON.stringify(data)).digest("hex");
// Native form POSTs need the same-origin Origin header for the CSRF check.
const safe={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Netlify-CDN-Cache-Control":"no-store","X-Frame-Options":"DENY","Referrer-Policy":"same-origin","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
function page(body,code=200){
 return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><meta name="referrer" content="same-origin">
 <title>Private transfer · Stitchbook</title>
 <style>body{font:16px/1.5 system-ui;background:#f5f7fa;color:#182437;margin:0;padding:1rem}main{max-width:36rem;margin:5vh auto;background:white;padding:1.5rem;border-radius:1.2rem}small{font-size:1rem;color:#00776c;font-weight:bold}h1{font-size:1.55rem}label{display:block;margin-top:1rem}textarea,output{box-sizing:border-box;display:block;overflow-wrap:anywhere;font:13px/1.4 monospace;padding:.6rem;border:1px solid #ccd8de;border-radius:6px;width:100%}button,a{display:inline-block;padding:.8rem 1.2rem;margin-top:1rem;background:#00776c;color:white;border:0;font:inherit;border-radius:10px;cursor:pointer}</style>
 <main><small>Stitchbook · Owner access</small>${body}</main></html>`,{status:code,headers:safe});
}
const failure=(reason,status=409)=>page("<h1>Transfer paused</h1><p>"+reason+"</p>",status);
const button=(action,label,version)=>`<form method="post" action="/api/move"><input type="hidden" name="version" value="${version}"><button name="action" value="${action}">${label}</button></form>`;
const report=data=>`<p>Revision ${data.rows.books[0].revision}</p><p>${Object.entries(data.rows).map(([table,rows])=>table+" "+rows.length).join(" · ")}</p><output aria-label="Receipt">${hash(data)}</output>`;
function show(saved){
 const doc=saved?.data;
 if(doc?.ready)return page("<h1>Transfer complete</h1>"+report(doc)+'<a href="/owner">Open owner dashboard</a>');
 if(!doc?.recipient||doc.expires<Date.now())return page("<h1>Transfer the existing shop</h1><p>Start a private transfer session for this site. No records will change in the original app.</p>"+button("start","Start secure transfer",saved?.etag||"0"));
 const summary=doc.staged?"<h1>Records verified</h1>"+report(doc.staged)+button("activate","Activate verified shop",saved.etag):"<h1>Import shop records</h1>";
 return page(summary+`<details ${doc.staged?"":"open"}><summary>Transfer details</summary><p>Public recipient key</p><output aria-label="Recipient">${doc.recipient}</output>
 <form method="post" action="/api/move"><input type="hidden" name="version" value="${saved.etag}"><label>Encrypted transfer package<textarea name="payload" required autocomplete="off" spellcheck="false"></textarea></label><button name="action" value="stage">Verify records</button></form></details>`);
}
export async function transferPage(request,user,store,allowed=operatorTag){
 const url=new URL(request.url);
 if(!user?.id||hash([url.origin,user.id])!==allowed)return failure("This transfer is limited to the project owner.",403);
 if(request.method!=="GET"&&(request.method!=="POST"||request.headers.get("origin")!==url.origin||
   request.headers.get("sec-fetch-site")==="cross-site"||!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")))return failure("Reopen from the private owner account.",403);
 try{
  const saved=await store.getWithMetadata(storageKey);
  if(request.method==="GET"||saved?.data.ready)return show(saved);
  if(Number(request.headers.get("content-length"))>4500000)return failure("Package too large.",413);
  const form=new URLSearchParams(await request.text()),action=form.get("action");
  if(form.get("version")!==(saved?.etag||"0"))return failure("A newer copy exists. Reopen the transfer.");
  const state=saved?.data;
  let proposed;
  if(action==="start"&&(!state||!state.ready&&state.expires<Date.now())){
   const keys=await generateKeyPair("RSA-OAEP-256",{extractable:true,modulusLength:3072});
   proposed={ready:false,expires:Date.now()+60*60*1000,
    recipient:Buffer.from(JSON.stringify(await exportJWK(keys.publicKey))).toString("base64url"),
    key:await exportJWK(keys.privateKey)};
  }else if(action==="stage"&&state?.expires>Date.now()){
   try{
    const key=await importJWK(state.key,"RSA-OAEP-256");
    const {plaintext}=await compactDecrypt(form.get("payload"),key,{keyManagementAlgorithms:["RSA-OAEP-256"],contentEncryptionAlgorithms:["A256GCM"]});
    const payload=JSON.parse(new TextDecoder().decode(plaintext));
    if(payload.ownerId!==user.id||payload.target!==url.origin||payload.purpose!=="Stitchbook shop transfer")return failure("Wrong recipient.",403);
    const staged=stage(payload.rows);
    if(user.email&&user.email.trim().toLowerCase()!==staged.ownerEmail)return failure("Owner email does not match.",403);
    staged.links=[{id:user.id,email:staged.ownerEmail,subject:staged.rows.books[0].owner}];
    proposed={...state,staged};
   }catch{return failure("Could not verify the encrypted package.",400)}
  }else if(action==="activate"&&state?.staged&&state.expires>Date.now()){
   // Replace all temporary key material in the same transaction as activation.
   proposed={...state.staged,ready:true};
  }else return failure("This transfer session is closed.");
  const write=await store.setJSON(storageKey,proposed,saved?{onlyIfMatch:saved.etag}:{onlyIfNew:true});
  if(!write.modified)return failure("Another session saved first. Reopen the transfer.");
  const confirmed=await store.getWithMetadata(storageKey);
  if(!confirmed?.etag||!isDeepStrictEqual(confirmed.data,proposed))return failure("Readback could not be confirmed.",503);
  return show(confirmed);
 }catch(error){
  const detail=error?.cause?.code || error?.code || error?.cause?.constructor?.name || error?.constructor?.name;
  const kind=/^[A-Za-z0-9_]{3,36}$/.test(detail||"")?detail:"unavailable";
  console.error("Stitchbook import",kind);
  return failure("Database check failed ("+kind+"). The previous app is unchanged.",503);
 }
}
