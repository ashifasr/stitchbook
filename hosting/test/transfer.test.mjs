import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,randomUUID} from "node:crypto";
import {pbkdf2Sync} from "node:crypto";
import {api,stage,storageKey} from "../compiled/server.mjs";

const site="https://unit.example.test";
const owner={id:"n1",email:"owner@example.test",team:true};
const employee={...owner,id:"n2",email:"worker@example.test"};
const login={role:"owner",name:"Shop Owner",action:"login",phone:"9876543210"};
const invite={type:"add",member:{name:"Tailor",email:employee.email,area:"employees"},registration:null,contact:{job:"",phone:"",joined:""}};
const stock={id:"s1",kind:"Stock",name:"Labels",qty:5,minimum:7,category:"Labels",unit:"pieces"};
function data(){
 const salt=randomUUID();
 return {books:[{owner:"original",revision:8,samples:0}],
 entries:[{owner:"original",id:"s1",position:1,data:JSON.stringify(stock)}],
 activity:[{owner:"original",revision:8,area:"owner",actor:"Shop Owner",description:"Added labels",at:"2026-01-01T00:00:00Z"}],
 employee_details:[],staff:[],profiles:[{owner:"original",subject:"original",email:owner.email,name:login.name,
 phone_check:salt+"."+pbkdf2Sync("+91"+login.phone,salt,100000,32,"sha256").toString("base64"),remembered:1,work_id:null}],
 removed_accounts:[{owner:"original",subject:"former"}]};
}
function fixture(){
 const rows=data();
 let value=null, version=0;
 const store={
  getWithMetadata:async key=>{assert.equal(key,storageKey);return value?{etag:String(version),data:structuredClone(value)}:null},
  async setJSON(key,data,conditions){
    assert.equal(key,storageKey);
    if(value?conditions.onlyIfMatch!==String(version):!conditions.onlyIfNew)return {modified:false};
    value=structuredClone(data);version++;
    return {modified:true,etag:String(version)};
  }
 };
 async function call(route,user,body,headers={}){
  const req=new Request(site+"/api/"+route,{method:body?"POST":"GET",headers:{origin:site,"content-type":"application/json",...headers},body:body?JSON.stringify(body):undefined});
  const res=await api(req,{store,verifiedUser:async()=>user});
  assert.match(res.headers.get("cache-control"),/no-store/);
  return {status:res.status,...await res.json()};
 }
 async function ready(){
  value={...stage(rows),ready:true};version++;
 }
 async function connected(){
  await ready();
  assert.equal((await call("account",owner,login)).ok,true);
 }
 return {call,ready,connected,rows,read:()=>structuredClone(value)};
}
test("incomplete or mixed shop data cannot be imported",()=>{
 const rows=data();const {activity,...partial}=rows;
 assert.throws(()=>stage(partial));
 rows.entries[0].owner="other";assert.throws(()=>stage(rows));
 rows.entries[0].owner="original";rows.entries[0].data="invalid";assert.throws(()=>stage(rows));
});
test("requires confirmed identity and phone, rejects spoofed identity, CSRF and unassigned users",async()=>{
 const {call,ready,read}=fixture();await ready();
 const fake={"oai-authenticated-user-id":"original","oai-authenticated-user-email":owner.email};
 assert.equal((await call("screen",null,undefined,fake)).status,403);
 assert.equal((await call("screen",{...owner,team:false})).status,403);
 assert.equal((await call("screen",employee,undefined,fake)).mode,"unassigned");
 assert.equal((await call("account",employee,login)).status,403);
 assert.equal((await call("account",owner,{...login,phone:"9876543211"})).status,400);
 assert.equal((await call("account",owner,login,{origin:"https://other.example.test"})).status,403);
 assert.equal((await call("account",owner,login)).ok,true);
 assert.equal((await call("screen",{...owner,id:"new"})).status,403);
 assert.equal((await call("screen?area=employees",owner)).mode,"restricted");
 assert.equal((await call("book?area=employees",owner)).status,403);
 assert.equal((await call("screen",owner)).book.entries[0].name,"Labels");
 assert.equal((await call("account",owner,{action:"logout"})).ok,true);
 assert.equal((await call("book?area=owner",owner)).status,403);
 assert.equal(read().links.length,1);
});
test("employee submission updates the owner, preserves attribution, permits wage linking and survives account deletion",async()=>{
 const {call,connected}=fixture();await connected();
 assert.equal((await call("team",owner,invite)).status,200);
 assert.equal((await call("account",employee,{action:"signup",name:"Tailor",phone:"9988776655",role:"employee"})).ok,true);
 assert.equal((await call("team",employee)).status,403);
 assert.equal((await call("book?area=owner",employee)).status,403);
 assert.equal((await call("screen",employee)).role,"employees");
 const work={id:"w1",kind:"Work",date:"2026-01-01",name:"Spoofed",workerId:"original",workType:"Body",pieces:15};
 const saved=await call("book?area=employees",employee,{revision:8,change:{type:"save",row:work}});
 assert.equal(saved.status,200);assert.equal(saved.entries.length,1);assert.equal(saved.entries[0].name,"Tailor");
 const summary=await call("book?area=owner",owner);
 assert.equal(summary.entries.length,2);assert.equal(summary.events.length,2);
 const source=summary.entries[0];assert.notEqual(source.workerId,"original");
 const wage={id:"p1",kind:"Wages",date:source.date,name:source.name,pieces:source.pieces,rate:12.5,source:{id:source.id,task:"Body",workerId:source.workerId}};
 assert.equal((await call("book?area=owner",owner,{revision:9,change:{type:"save",row:wage}})).revision,10);
 assert.equal((await call("book?area=employees",employee)).entries.length,1);
 const member=(await call("team",owner)).members[0];
 assert.equal(member.totalPieces,15);
 assert.equal((await call("team",owner,{type:"delete",confirm:true,email:employee.email,registration:member.registration})).ok,true);
 assert.equal((await call("book?area=employees",employee)).status,403);
 assert.equal((await call("book?area=owner",owner)).entries.length,3);
});
test("two simultaneous updates cannot overwrite each other",async()=>{
 const {call,connected,read}=fixture();await connected();
 const save=n=>call("book?area=owner",owner,{revision:8,change:{type:"save",row:{...stock,id:"s"+n}}});
 const result=await Promise.all([save(2),save(3)]);
 assert.deepEqual(result.map(r=>r.status).sort(),[200,409]);
 assert.equal(read().rows.entries.length,2);
 assert.equal(read().rows.books[0].revision,9);
 assert.equal((await call("book?area=owner&revision=9",owner)).unchanged,true);
});

test("team user is set by Netlify, never by request headers",async()=>{
 const {default:fn}=await import("../functions/stitchbook.mjs");
 const req=new Request(site+"/api/screen",{headers:{"x-nf-user":"owner","oai-authenticated-user-id":"owner"}});
 assert.equal((await fn(req,{site:{url:site}})).status,403);
 assert.equal((await fn(req,{site:{url:site},user:{...owner,expiresAt:new Date(0)}})).status,403);
 assert.equal((await fn(req,{site:{url:"https://another.test"},user:owner})).status,403);
});

test("authorized dashboard checks skip idle database work, never cache entries and expire on a write",async()=>{
 const {pollingCache}=await import("../postgres.mjs");
 const entries=new Map();
 const cache=pollingCache(()=>({get:async k=>entries.get(k),setJSON:async(k,v)=>entries.set(k,v),set:async(k,v)=>entries.set(k,v)}));
 const first=await cache.begin(owner,"owner","8");
 assert.equal(first.hit,false);await first.remember();
 assert.ok((await cache.begin(owner,"owner","8")).hit);
 assert.ok(!(await cache.begin(employee,"owner","8")).hit);
 assert.ok(!(await cache.begin(owner,"employees","8")).hit);
 assert.ok(!(await cache.begin(owner,"owner","9")).hit);
 assert.ok(!JSON.stringify([...entries]).includes("owner"));
 await cache.invalidate();
 assert.ok(!(await cache.begin(owner,"owner","8")).hit);
});

test("Postgres migration, encrypted intake, activation and persistent access",async()=>{
 const {NetlifyDB}=await import("@netlify/database-dev");
 const {getDatabase}=await import("@netlify/database");
 const {workspaceStore}=await import("../postgres.mjs");
 const {transferPage}=await import("../private-transfer.mjs");
 const {CompactEncrypt,importJWK}=await import("jose");
 const server=new NetlifyDB();
 const db=getDatabase({connectionString:await server.start()});
 try{
  const migrations=await server.applyMigrations("../netlify/database/migrations");
  assert.ok(migrations.length>=1);
  const store=workspaceStore(()=>db);
  const allowed=createHash("sha256").update(JSON.stringify([site,owner.id])).digest("hex");
  const send=(form,user=owner,origin=site)=>transferPage(new Request(site+"/api/move",form?{
    method:"POST",headers:{origin},body:new URLSearchParams(form)
  }:{}),user,store,allowed);
  assert.equal((await send(null,employee)).status,403);
  assert.equal((await send({action:"start",version:"0"},owner,"https://bad.example.test")).status,403);
  const entry=await send();
  assert.equal(entry.headers.get("referrer-policy"),"same-origin");
  assert.match(await entry.text(),/<meta name="referrer" content="same-origin">/);
  assert.equal((await send({action:"start",version:"0"},owner,"null")).status,403);
  const result=await send({action:"start",version:"0"});
  assert.equal(result.status,200);
  const pub=(await result.text()).match(/aria-label="Recipient">([^<]+)/)[1];
  const key=await importJWK(JSON.parse(Buffer.from(pub,"base64url")),"RSA-OAEP-256");
  const rows=data();
  const payload=await new CompactEncrypt(Buffer.from(JSON.stringify({purpose:"Stitchbook shop transfer",target:site,ownerId:owner.id,rows})))
    .setProtectedHeader({alg:"RSA-OAEP-256",enc:"A256GCM"}).encrypt(key);
  assert.equal((await send({action:"stage",version:"1",payload:"broken"})).status,400);
  const staged=await send({action:"stage",version:"1",payload});
  assert.equal(staged.status,200);assert.match(await staged.text(),/Records verified/);
  const call=async(route,body)=>api(new Request(site+"/api/"+route,{method:body?"POST":"GET",headers:{origin:site,"content-type":"application/json"},body:body?JSON.stringify(body):undefined}),{store:workspaceStore(()=>db),verifiedUser:async()=>owner});
  assert.equal((await call("screen")).status,503);
  const active=await send({action:"activate",version:"2"});
  assert.equal(active.status,200);assert.match(await active.text(),/Transfer complete/);
  const before=await store.getWithMetadata(storageKey);
  assert.equal(before.data.key,undefined);
  assert.deepEqual(before.data.rows.removed_accounts,rows.removed_accounts);
  assert.equal(before.data.rows.profiles[0].remembered,0);
  assert.equal((await (await call("screen")).json()).mode,"profile");
  assert.equal((await call("account",login)).status,200);
  assert.equal((await store.setJSON(storageKey,before.data,{onlyIfMatch:before.etag})).modified,false);
  const loaded=await (await call("screen?area=owner")).json();
  assert.equal(loaded.role,"owner");assert.deepEqual(loaded.book.entries,[stock]);assert.equal(loaded.book.events.length,1);
  assert.match(await (await send({action:"start",version:"0"})).text(),/Transfer complete/);
 }finally{await db.pool.end();await server.stop();}
});
