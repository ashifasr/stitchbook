import {createHash,timingSafeEqual} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {openDatabase,inRequest,tables} from "./runtime.mjs";
import {currentAccount,readBook} from "../db/book";
import {activeAccess} from "../db/accounts";
import {permitted,project} from "../db/policy";
import {areas,nowDay} from "../app/model";
import * as book from "../app/api/book/route";
import * as account from "../app/api/account/route";
import * as team from "../app/api/team/route";

export const storageKey="unit-v1";
const routes={book,account,team};
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(status,error)=>json({error},status);
const denied=()=>fail(403,"Sign in with your assigned Stitchbook account.");
const stale=()=>fail(409,"Someone else saved first. Refresh the page and try again.");
const waiting=()=>fail(503,"The owner is setting up this workspace. Use your current app for now.");
const checksum=value=>createHash("sha256").update(value).digest("hex");

export function stage(rows){
  const database=openDatabase(rows);
  try{
    const restored=JSON.parse(JSON.stringify(database.dump()));
    if(!isDeepStrictEqual(restored,rows))throw Error("Database round trip failed");
    const primary=restored.profiles.find(p=>p.subject===restored.books[0].owner);
    if(!primary?.email || !primary.phone_check)throw Error("Requires the registered owner");
    // The old host's remembered state cannot authenticate a new device.
    for(const p of restored.profiles) p.remembered=0;
    return {version:1,ready:false,rows:restored,ownerEmail:primary.email.trim().toLowerCase(),links:[]};
  }finally{database.close();}
}

// Import is off unless a one-time high-entropy verifier is configured outside the repo.
// The only possible transitions are empty -> staged -> live. A live shop cannot be replaced.
async function transfer(request,store,proof){
  const supplied=request.headers.get("x-stitchbook-transfer")||"";
  if(!/^[a-f0-9]{64}$/.test(proof||"")||supplied.length<40||
    !timingSafeEqual(Buffer.from(checksum(supplied)),Buffer.from(proof)))return fail(404,"Not found");
  const body=await request.json();
  const snapshot=stage(body.rows);
  const existing=await store.getWithMetadata(storageKey,{type:"json"});
  if(existing?.data.ready)return fail(409,"This workspace is already live.");
  if(body.action==="stage"){
    if(!existing){
      const saved=await store.setJSON(storageKey,snapshot,{onlyIfNew:true});
      if(!saved.modified)return stale();
    }else if(!isDeepStrictEqual(snapshot,existing.data)){
      // Allow refreshing a staged snapshot only against the exact previous checksum.
      if(!existing.etag||body.previous!==checksum(JSON.stringify(existing.data)))return stale();
      if(!(await store.setJSON(storageKey,snapshot,{onlyIfMatch:existing.etag})).modified)return stale();
    }
  }else if(body.action==="activate"){
    if(!existing?.etag||!isDeepStrictEqual(snapshot,existing.data))return stale();
    snapshot.ready=true;
    if(!(await store.setJSON(storageKey,snapshot,{onlyIfMatch:existing.etag})).modified)return stale();
  }else return fail(400,"Choose a transfer operation.");
  const readback=await store.getWithMetadata(storageKey,{type:"json"});
  if(!readback?.etag||!isDeepStrictEqual(readback.data,snapshot))throw Error("Stored data mismatch");
  return json({verified:true,ready:snapshot.ready,revision:snapshot.rows.books[0].revision,
    checksum:checksum(JSON.stringify(snapshot)),counts:Object.fromEntries(tables.map(t=>[t,snapshot.rows[t].length]))});
}

async function screen(request){
  const area=new URL(request.url).searchParams.get("area")||"";
  if(area&&!areas.includes(area))return fail(404,"Unknown workspace.");
  const a=await currentAccount();
  if(!a)return denied();
  const owner=a.subject===a.owner;
  if(area==="employees"&&owner)return json({mode:"restricted"});
  const user=activeAccess(a);
  if(!user){
    if(!owner&&!a.member)return json({mode:"unassigned",removed:a.removed});
    return json({mode:"profile",owner,existing:!!a.profile,removed:a.removed,invited:!!a.member});
  }
  if(!area&&!owner||area&&!permitted(user,area))return json({mode:"assigned",role:user.role});
  const data=await readBook(user.owner,area==="owner");
  return json({mode:"app",actor:user.actor,role:user.role,day:nowDay(),book:project(data,area||"owner",user)});
}

async function handle(request,{store,verifiedUser,proof}){
  const url=new URL(request.url),method=request.method;
  const endpoint=url.pathname.match(/^\/api\/(screen|account|book|team|transfer)\/?$/)?.[1];
  if(!endpoint)return fail(404,"Not found");
  if(method==="POST"){
    if(request.headers.get("content-type")?.split(";")[0]!=="application/json" ||
       (endpoint!=="transfer"&&request.headers.get("origin")!==url.origin) ||
       request.headers.get("sec-fetch-site")==="cross-site")return denied();
    if(Number(request.headers.get("content-length"))>4500000)return fail(413,"That file is too large.");
    if(endpoint==="transfer")return transfer(request,store,proof);
  }else if(method!=="GET")return fail(405,"Unsupported method.");
  if(endpoint==="screen"?method!=="GET":!routes[endpoint]?.[method])return fail(405,"Unsupported method.");
  const user=await verifiedUser();
  if(!user?.id||!user.email||!user.confirmedAt)return denied();
  const email=user.email.trim().toLowerCase();
  const current=await store.getWithMetadata(storageKey,{type:"json"});
  if(!current?.data?.ready || current.data.version!==1 || !current.etag)return waiting();
  const data=current.data;
  const {rows,links}=data, owner=rows.books[0].owner;
  // First claim requires BOTH a verified email and the existing profile check.
  // Future sessions are pinned to the same immutable Netlify user ID.
  const link=links.find(l=>l.id===user.id);
  if(link&&link.email!==email||links.some(l=>l.email===email&&l.id!==user.id))return denied();
  const prior=rows.profiles.find(p=>p.email===email);
  const subject=link?.subject??(email===data.ownerEmail?owner:prior?.subject??"netlify-"+user.id);
  if((subject===owner)!==(email===data.ownerEmail))return denied();
  if(!link&&prior?.remembered)return denied();
  const database=openDatabase(rows);
  try{
    const res=await inRequest(database.db,{email,subject},async()=>{
      if(endpoint==="screen")return screen(request);
      // Department access is assigned by the owner. No public signup can
      // inject production work or assume the identity of a former employee.
      if(endpoint==="account"&&subject!==owner&&!rows.staff.some(m=>m.email===email))return denied();
      return routes[endpoint][method](request);
    });
    if(!res.ok||method!=="POST")return res;
    const next=database.dump();
    if(!link&&next.profiles.some(p=>p.subject===subject&&p.remembered))links.push({email,subject,id:user.id});
    const write=await store.setJSON(storageKey,{...data,rows:next},{onlyIfMatch:current.etag});
    if(!write.modified)return stale();
    return res;
  }finally{database.close();}
}

export async function api(request,dependencies){
  try{
    const response=await handle(request,dependencies);
    response.headers.set("Netlify-CDN-Cache-Control","no-store");
    response.headers.set("Cache-Control","private, no-store");
    response.headers.set("X-Content-Type-Options","nosniff");
    return response;
  }catch{
    return fail(503,"Could not confirm the change. Reload your records before trying again.");
  }
}
