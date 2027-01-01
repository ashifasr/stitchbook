import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID,pbkdf2Sync} from "node:crypto";
import {api,validateSnapshot,storageKey,employeeAccess} from "../compiled/server.mjs";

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
function unit(source,links=[{id:owner.id,email:owner.email,subject:"original"}]){
 const rows=validateSnapshot(source);
 assert.deepEqual(rows,source);
 rows.profiles[0].remembered=0;
 return {version:1,rows,ready:true,ownerEmail:owner.email,links};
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
  return {status:res.status,cookie:res.headers.get("set-cookie"),...await res.json()};
 }
 async function ready(){
  value=unit(rows,[]);version++;
 }
 async function connected(){
  await ready();
  assert.equal((await call("account",owner,login)).ok,true);
 }
 return {store,call,ready,connected,rows,read:()=>structuredClone(value)};
}
test("incomplete or mixed shop data is rejected",()=>{
 const rows=data();const {activity,...partial}=rows;
 assert.throws(()=>validateSnapshot(partial));
 rows.entries[0].owner="other";assert.throws(()=>validateSnapshot(rows));
 rows.entries[0].owner="original";rows.entries[0].data="invalid";assert.throws(()=>validateSnapshot(rows));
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

test("the one-time transfer route is gone for both reads and writes",async()=>{
 const {default:fn}=await import("../functions/stitchbook.mjs");
 for(const method of ["GET","POST"]){
   const res=await fn(new Request(site+"/api/move",{method}),{site:{url:site},user:owner});
   assert.equal(res.status,404);
   assert.match(res.headers.get("cache-control"),/no-store/);
 }
});

test("Postgres persists the linked shop, login, employee uploads and wage after reconnect",async()=>{
 const {NetlifyDB}=await import("@netlify/database-dev");
 const {getDatabase}=await import("@netlify/database");
 const {workspaceStore}=await import("../postgres.mjs");
 const server=new NetlifyDB();
 const connectionString=await server.start();
 let db=getDatabase({connectionString});
 try{
  const migrations=await server.applyMigrations("../netlify/database/migrations");
  assert.ok(migrations.length>=1);
  const store=workspaceStore(()=>db);
  const call=async(route,body,user=owner)=>api(new Request(site+"/api/"+route,{method:body?"POST":"GET",headers:{origin:site,"content-type":"application/json"},body:body?JSON.stringify(body):undefined}),{store:workspaceStore(()=>db),verifiedUser:async()=>user});
  assert.equal((await call("screen")).status,503);
  const rows=data();
  const copy=unit(rows);
  assert.ok((await store.setJSON(storageKey,copy,{onlyIfNew:true})).modified);
  assert.equal((await store.setJSON(storageKey,unit(data()),{onlyIfNew:true})).modified,false);
  const before=await store.getWithMetadata(storageKey);
  assert.deepEqual(before.data,copy);
  assert.equal((await (await call("screen")).json()).mode,"profile");
  assert.equal((await call("account",login)).status,200);
  assert.equal((await store.setJSON(storageKey,before.data,{onlyIfMatch:before.etag})).modified,false);
  const loaded=await (await call("screen?area=owner")).json();
  assert.equal(loaded.role,"owner");assert.deepEqual(loaded.book.entries,[stock]);assert.equal(loaded.book.events.length,1);
  assert.equal((await call("team",invite)).status,200);
  assert.equal((await call("account",{action:"signup",role:"employee",name:"Tailor",phone:"9988776655"},employee)).status,200);
  const work={id:"w1",kind:"Work",date:"2026-12-01",name:"Tailor",pieces:17,workType:"Other"};
  assert.equal((await call("book?area=employees",{revision:8,change:{type:"save",row:work}},employee)).status,200);
  const snapshot=await (await call("book?area=owner")).json();
  const task=snapshot.entries.find(row=>row.id===work.id);
  assert.equal(task.pieces,17);assert.equal(task.workType,"Other");
  const wage={id:"pay",kind:"Wages",date:task.date,name:task.name,pieces:task.pieces,rate:12.5,source:{id:task.id,task:task.workType,workerId:task.workerId}};
  assert.equal((await call("book?area=owner",{revision:snapshot.revision,change:{type:"save",row:wage}})).status,200);
  await db.pool.end();db=getDatabase({connectionString});
  const after=await (await call("screen?area=owner")).json();
  const saved=after.book.entries.find(row=>row.id===wage.id);
  assert.equal(saved.rate*saved.pieces,212.50);
  assert.equal(saved.source.id,work.id);
  const personal=await (await call("screen?area=employees",null,employee)).json();
  assert.deepEqual(personal.book.entries.map(row=>row.kind),["Work"]);
  assert.equal((await call("book?area=owner",null,employee)).status,403);
  assert.deepEqual((await store.getWithMetadata(storageKey)).data.rows.removed_accounts,rows.removed_accounts);
 }finally{await db.pool.end();await server.stop();}
});

test("team sign-in starts Netlify login and only returns to a permitted local route",async()=>{
 const {default:fn}=await import("../functions/stitchbook.mjs");
 const start=async(area,user,method="GET")=>fn(new Request(site+"/api/team-sign-in?area="+encodeURIComponent(area),{method}),{site:{url:site},user});
 const auth=await start("employees");
 assert.equal(auth.status,401);
 assert.equal(auth.headers.get("x-nf-sign-in"),"/employees/");
 assert.match(auth.headers.get("cache-control"),/no-store/);
 assert.equal((await start("owner")).headers.get("x-nf-sign-in"),"/owner/");
 assert.equal((await start("//outside.test")).headers.get("x-nf-sign-in"),"/");
 const done=await start("orders",owner);
 assert.equal(done.status,303);
 assert.equal(done.headers.get("location"),"/orders/");
 assert.equal((await start("outside.test",owner)).headers.get("location"),"/");
 assert.equal((await start("owner",owner,"POST")).status,403);
 assert.equal((await start("owner",{...owner,expiresAt:new Date(0)})).status,403);
});

const contact={phone:"9988776655",job:"Tailor",joined:""};
const addPhone={type:"add",issueLink:true,member:{email:"",name:"Anu Kumar",area:"employees"},registration:null,contact};
const details={name:addPhone.member.name,phone:contact.phone};
async function issue(f,change={}){
 const r=await f.call("team",owner,{...addPhone,...change});
 assert.equal(r.status,200,r.error);
 assert.match(r.invite.token,/^[A-Za-z0-9_-]{43}$/);
 assert.ok(Math.abs(r.invite.expires-Date.now()-86400000)<5000);
 assert.equal(r.invite.area,(change.member||addPhone.member).area);
 const m=r.members.find(m=>m.name===r.invite.name);
 return {token:r.invite.token,email:m.email,registration:m.registration};
}
async function redeem(f,token,extra={},headers={}){
 const req=new Request(site+"/auth/employee",{method:"POST",headers:{origin:site,"content-type":"application/json",...headers},body:JSON.stringify({token,...extra})});
 const res=await employeeAccess(req,{store:f.store});
 const cookie=res.headers.get("set-cookie");
 assert.match(res.headers.get("cache-control"),/no-store/);
 if(res.status===200&&cookie){
  assert.match(cookie,/^__Host-stitchbook-employee=[A-Za-z0-9_-]{43}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
  assert.equal(JSON.stringify(f.read()).includes(cookie.split(";")[0].split("=")[1]),false);
 }else if(res.status===200)assert.ok(headers.cookie);
 else assert.equal(cookie,null);
 return {status:res.status,headers:{cookie:cookie?.split(";")[0]||""},...await res.json()};
}

test("a private link opens daily work without a form, preserving work attribution and wages",async()=>{
 const f=fixture();await f.connected();
 const {token,email,registration}=await issue(f);
 assert.ok(email.endsWith("@staff.invalid"));assert.equal(registration,null);
 assert.equal(JSON.stringify(f.read()).includes(token),false);
 assert.equal((await f.call("screen?area=employees",null)).signIn,true);
 assert.equal((await f.call("staff-link",null,{email,registration})).status,403);
 assert.equal((await f.call("staff-link",employee,{email,registration})).status,403);
 assert.equal((await f.call("staff-link",owner,{email:owner.email,registration:null})).status,400);
 assert.equal((await f.call("team",owner)).invite,undefined);
 const joined=await redeem(f,token);
 assert.equal(joined.status,200);assert.equal(joined.area,"employees");
 const {headers}=joined;
 const session=f.read().staffSessions[0];
 assert.equal(JSON.stringify(f.read()).includes(token),false);
 assert.equal((await redeem(f,token,{},headers)).status,200);
 assert.deepEqual(f.read().staffSessions,[session]);
 assert.equal((await redeem(f,token)).status,400);
 assert.equal((await f.call("screen",null,null,headers)).role,"employees");
 const page=await f.call("screen?area=employees",null,null,headers);
 assert.equal(page.actor,details.name);assert.deepEqual(page.book.entries,[]);
 for(const path of ["team","book?area=owner","book?area=orders","book?area=packing","book?area=stitching"])
   assert.equal((await f.call(path,null,null,headers)).status,403);
 assert.equal((await f.call("screen?area=owner",null,null,headers)).mode,"assigned");
 assert.equal((await f.call("staff-link",null,{email,registration},headers)).status,403);
 assert.equal((await f.call("account",null,login,headers)).status,403);
 assert.equal((await f.call("screen?area=employees",owner,null,headers)).mode,"restricted");
 assert.equal((await f.call("screen?area=employees",null,null,{cookie:headers.cookie+"a"})).status,403);
 const work={id:"record",kind:"Work",date:"2026-01-01",name:"This name must not be used",workType:"Other",other:"Sleeves",pieces:23};
 const saved=await f.call("book?area=employees",null,{revision:8,change:{type:"save",row:work}},headers);
 assert.equal(saved.status,200);
 const book=await f.call("book?area=owner",owner);
 assert.equal(book.entries[0].name,details.name);
 assert.equal(book.entries[0].pieces,23);
 assert.equal(book.entries[0].other,"Sleeves");
 const member=(await f.call("team",owner)).members[0];
 assert.equal(member.totalPieces,23);
 const wage={id:"wage",kind:"Wages",name:details.name,date:work.date,rate:12.5,pieces:23,
    source:{id:work.id,task:"Other · Sleeves",workerId:book.entries[0].workerId}};
 assert.equal((await f.call("book?area=owner",owner,{revision:9,change:{type:"save",row:wage}})).status,200);
 const stale=await f.call("staff-link",owner,{email,registration:null});
 assert.equal(stale.status,409);
 assert.equal(stale.invite,undefined);
 assert.equal(stale.members[0].registration,member.registration);
 const next=await f.call("staff-link",owner,{email,registration:member.registration});
 assert.equal(next.status,200);
 const again=await redeem(f,next.invite.token);
 assert.equal(again.status,200);
 assert.equal((await f.call("screen",null,null,headers)).status,403);
 const latest=await f.call("book?area=employees",null,null,again.headers);
 assert.deepEqual(latest.entries.map(e=>e.id),["record"]);
 const ended=await f.call("account",null,{action:"logout"},again.headers);
 assert.equal(ended.ok,true);assert.match(ended.cookie,/Max-Age=0/);
 assert.equal((await f.call("screen",null,null,again.headers)).status,403);
});

test("extra identity fields, replaced or expired links and foreign origins cannot grant access",async()=>{
 const f=fixture();await f.connected();
 const {token,email}=await issue(f);
 const snapshot=f.read();
 for(const extra of [{name:"Someone Else"},{phone:"9876543210"},{role:"owner"},{area:"owner"},{email:owner.email},{token:"1234"}])
  assert.equal((await redeem(f,token,extra)).status,400);
 assert.equal((await redeem(f,undefined,{...details,code:"123456789012"})).status,400);
 assert.equal((await f.call("staff-code",owner,{email,registration:null})).status,404);
 assert.equal((await f.call("team",owner,{...addPhone,issueCode:true})).status,409);
 assert.equal((await redeem(f,token,{},{origin:"https://attacker.test"})).status,403);
 assert.equal((await redeem(f,token,{},{"sec-fetch-site":"cross-site"})).status,403);
 assert.deepEqual(f.read(),snapshot);
 const second=await f.call("staff-link",owner,{email,registration:null});
 assert.equal(second.status,200);
 assert.equal((await redeem(f,token)).status,400);
 const store=f.store;
 const val=await store.getWithMetadata(storageKey);
 val.data.staffInvites[0].expires=Date.now()-1;
 await store.setJSON(storageKey,val.data,{onlyIfMatch:val.etag});
 assert.equal((await redeem(f,second.invite.token)).status,400);
 const third=await f.call("staff-link",owner,{email,registration:null});
 assert.equal((await f.call("team",owner,{type:"remove",email})).status,200);
 assert.equal((await redeem(f,third.invite.token)).status,400);
 assert.equal(f.read().rows.profiles.length,1);
});

test("only one phone can claim a link, and revoking an assignment invalidates all access",async()=>{
 const f=fixture();await f.connected();
 const {token,email}=await issue(f,{member:{...addPhone.member,area:"stitching"}});
 const attempts=await Promise.all([redeem(f,token),redeem(f,token)]);
 assert.equal(attempts.filter(r=>r.ok).length,1);
 const {headers}=attempts.find(r=>r.ok);
 assert.equal((await f.call("screen",null,null,headers)).role,"stitching");
 assert.equal((await f.call("book?area=stitching",null,null,headers)).status,200);
 assert.equal((await f.call("book?area=employees",null,null,headers)).status,200);
 assert.equal((await f.call("book?area=packing",null,null,headers)).status,403);
 assert.equal((await f.call("team",owner,{type:"remove",email})).status,200);
 assert.equal((await f.call("book?area=stitching",null,null,headers)).status,403);
 assert.equal(f.read().staffSessions.length,0);
});

test("a deleted employee cannot reuse a pending link or old session",async()=>{
 const f=fixture();await f.connected();const {token,email}=await issue(f);
 const {headers}=await redeem(f,token);
 const {registration}=(await f.call("team",owner)).members[0];
 const pending=await f.call("staff-link",owner,{email,registration});
 assert.equal((await f.call("team",owner,{type:"delete",email,registration,confirm:true})).status,200);
 assert.equal((await f.call("screen",null,null,headers)).status,403);
 assert.equal((await redeem(f,pending.invite.token)).status,400);
 assert.equal(f.read().rows.profiles.length,1);
});

test("employee linking rejects an authenticated team account or a different host",async()=>{
 const {default:fn}=await import("../functions/employee-sign-in.mjs");
 const req=new Request(site+"/auth/employee",{method:"POST"});
 assert.equal((await fn(req,{site:{url:site},user:owner})).status,403);
 assert.equal((await fn(req,{site:{url:"https://other.example.test"}})).status,403);
});


test("a shared phone cannot silently change employees or consume a second employee’s invitation",async()=>{
 const f=fixture();await f.connected();
 const first=await issue(f);
 const {headers}=await redeem(f,first.token);
 const second=await issue(f,{member:{...addPhone.member,name:"Other employee"},contact:{...contact,phone:"9876543212"}});
 assert.equal((await redeem(f,second.token,{},headers)).status,409);
 assert.equal((await f.call("screen?area=employees",null,null,headers)).actor,details.name);
 const connected=await redeem(f,second.token);
 assert.equal(connected.status,200);
 assert.equal((await f.call("screen?area=employees",null,null,connected.headers)).actor,"Other employee");
});

test("existing phones keep access after the upgrade, and a phone change cancels open links and sessions",async()=>{
 const f=fixture();await f.connected();
 const {token,email}=await issue(f);
 const {headers}=await redeem(f,token);
 const val=await f.store.getWithMetadata(storageKey);
 delete val.data.staffSessions[0].inviteHash;
 val.data.staffCodes=[{email,hash:"legacy",expires:Date.now()+3600000}];
 await f.store.setJSON(storageKey,val.data,{onlyIfMatch:val.etag});
 assert.equal((await f.call("screen?area=employees",null,null,headers)).actor,details.name);
 const {registration}=(await f.call("team",owner)).members[0];
 const pending=await f.call("staff-link",owner,{email,registration});
 assert.equal(f.read().staffCodes,undefined);
 const edited=await f.call("team",owner,{type:"add",member:{...addPhone.member,email},registration,contact:{...contact,phone:"9876543211"}});
 assert.equal(edited.status,200);
 assert.equal((await redeem(f,pending.invite.token)).status,400);
 assert.equal((await f.call("screen",null,null,headers)).status,403);
 const fresh=await f.call("staff-link",owner,{email,registration});
 assert.equal((await redeem(f,fresh.invite.token)).status,200);
});

test("opening a link preview or sending an incomplete link does not use it",async()=>{
 const f=fixture();await f.connected();
 const {token}=await issue(f);
 const preview=await employeeAccess(new Request(site+"/auth/employee"),{store:f.store});
 assert.equal(preview.status,403);
 assert.equal((await redeem(f,token.slice(0,-1))).status,400);
 assert.equal((await redeem(f,token)).status,200);
});
