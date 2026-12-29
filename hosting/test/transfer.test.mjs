import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,randomBytes,randomUUID} from "node:crypto";
import {pbkdf2Sync} from "node:crypto";
import {api,stage,storageKey} from "../compiled/server.mjs";

const site="https://unit.example.test";
const owner={id:"n1",email:"owner@example.test",confirmedAt:"2026-01-01T01:00:00Z"};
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
 const rows=data(), secret=randomBytes(32).toString("hex"),proof=createHash("sha256").update(secret).digest("hex");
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
  const res=await api(req,{store,proof,verifiedUser:async()=>user});
  assert.match(res.headers.get("cache-control"),/no-store/);
  return {status:res.status,...await res.json()};
 }
 const send=(action,source=rows,previous)=>call("transfer",null,{action,rows:source,previous},{"x-stitchbook-transfer":secret});
 async function ready(){
  assert.equal((await send("stage")).verified,true);
  assert.equal((await send("activate")).ready,true);
 }
 async function connected(){
  await ready();
  assert.equal((await call("account",owner,login)).ok,true);
 }
 return {call,send,ready,connected,rows,read:()=>structuredClone(value)};
}
test("private import reads every table back, checks source changes and seals the live shop",async()=>{
 const {call,send,rows,read}=fixture();
 assert.equal((await call("transfer",null,{action:"stage",rows})).status,404);
 assert.equal(read(),null);
 const first=await send("stage");
 assert.equal(first.verified,true);assert.equal(first.counts.activity,1);
 assert.equal((await call("screen",owner)).status,503);
 const updated=structuredClone(rows);updated.books[0].revision++;
 assert.equal((await send("activate",updated)).status,409);
 assert.equal((await send("stage",updated)).status,409);
 assert.equal((await send("stage",updated,first.checksum)).revision,9);
 assert.equal((await send("activate",updated)).ready,true);
 assert.equal((await send("stage")).status,409);
 assert.deepEqual(read().rows.removed_accounts,rows.removed_accounts);
 assert.equal(read().rows.profiles[0].remembered,0);
 assert.equal((await call("screen",owner)).mode,"profile");
});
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
 assert.equal((await call("screen",{...owner,confirmedAt:null})).status,403);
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

test("Netlify Blobs emulator persists a complete shop between sessions",async()=>{
 const {getStore}=await import("@netlify/blobs");
 const {BlobsServer}=await import("@netlify/blobs/server");
 const {mkdtemp,rm}=await import("node:fs/promises");
 const {tmpdir}=await import("node:os");
 const {join}=await import("node:path");
 const directory=await mkdtemp(join(tmpdir(),"stitchbook-test-"));
 const secret=randomBytes(32).toString("hex"),proof=createHash("sha256").update(secret).digest("hex");
 let server;
 async function reopen(){
   server=new BlobsServer({directory,token:secret});
   const {address}=await server.start();
   return getStore({name:"stitchbook",apiURL:address,siteID:"fixture",token:secret,consistency:"strong"});
 }
 try{
  let store=await reopen();
  const send=async(route,body)=>api(new Request(site+"/api/"+route,{
   method:body?"POST":"GET",headers:{"content-type":"application/json","origin":site,"x-stitchbook-transfer":secret},
   body:body?JSON.stringify(body):undefined
  }),{store,verifiedUser:async()=>owner,proof});
  const rows=data();
  for(const action of ["stage","activate"]){
    const response=await send("transfer",{action,rows});
    assert.equal(response.status,200);
    assert.equal((await response.json()).verified,true);
  }
  const before=await store.getWithMetadata(storageKey,{type:"json"});
  assert.equal((await send("account",login)).status,200);
  const staleWrite=await store.setJSON(storageKey,before.data,{onlyIfMatch:before.etag});
  assert.equal(staleWrite.modified,false);
  await server.stop();store=await reopen();
  const loaded=await (await send("screen?area=owner")).json();
  assert.equal(loaded.role,"owner");
  assert.deepEqual(loaded.book.entries,[stock]);
  assert.equal(loaded.book.events.length,1);
 }finally{await server.stop();await rm(directory,{recursive:true,force:true});}
});
