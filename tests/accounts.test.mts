import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {activeAccess,loadAccount,normalizePhone,updateAccount,deleteMember,teamDirectory,saveMember,type Identity} from "../db/accounts";
import {permitted,plan,project} from "../db/policy";
import {blankContact,nowDay,backupSchema,changeBook,csv,filterWork,workLabel,type Book,type Work} from "../app/model";
function setup(){
 const sql=new DatabaseSync(":memory:");
 for(const f of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+f,"utf8"));
 const db={prepare:(q:string)=>({bind:(...args:(string|number|null)[])=>({run:()=>q.startsWith("SELECT")?{results:sql.prepare(q).all(...args)}:{meta:sql.prepare(q).run(...args)}})}),batch:(tx:{run:()=>unknown}[])=>{
  sql.exec("BEGIN");try{const results=tx.map(x=>x.run());sql.exec("COMMIT");return results}catch(err){sql.exec("ROLLBACK");throw err}
 }} as unknown as D1Database;
 const read=(person:Identity)=>loadAccount(db,person);
 const update=async(person:Identity,data:object)=>(await updateAccount(db,await read(person),data)).ok;
 const access=async(person:Identity)=>activeAccess(await read(person));
 return {sql,db,read,update,access};
}
const owner={owner:"a",email:"admin@example.test",subject:"a"};
const staff={owner:"a",email:"worker@example.test",subject:"b"};
const login={action:"login",name:"Test User",phone:"1234567890",role:"employee"};
const signup={...login,action:"signup"};
test("phone formats and malformed numbers",()=>{
 assert.equal(normalizePhone("12345 67890"),"+911234567890");
 assert.equal(normalizePhone("0 12345 67890"),"+911234567890");
 assert.equal(normalizePhone("+91-1234567890"),"+911234567890");
 assert.equal(normalizePhone("+971 50 123 4567"),"+971501234567");
 for(const invalid of ["000","91","phone number","+91 567","123+45","99.9x677.776"])assert.equal(normalizePhone(invalid),null);
});
test("only the fixed account can select Owner and it cannot use the Employee app",async()=>{
 const {access,update,read,sql}=setup();
 assert.equal(await access(owner),null);
 assert.equal(await update(owner,signup),false);
 assert.equal(await update(staff,{...signup,role:"owner"}),false);
 assert.equal(await update(staff,login),false);
 assert.ok(await update(owner,{...login,role:"owner"}));
 const manager=await access(owner);
 assert.equal(manager!.role,"owner");
 assert.equal(manager!.actor,login.name);
 assert.ok(!permitted(manager!,"employees")&&permitted(manager!,"orders")&&permitted(manager!,"owner"));
 assert.equal((await read(owner)).profile!.phoneCheck.includes(login.phone),false);
 assert.equal(await access(staff),null);
 assert.ok(await update(owner,{action:"logout"}));
 assert.equal(await access(owner),null);
 assert.equal(await update(owner,{...signup,role:"owner",name:"New User"}),false);
 assert.ok(await update(owner,{...login,role:"owner",name:" TEST   USER ",phone:"+911234567890"}));
 assert.equal((await access(owner))!.role,"owner");
 sql.close();
});
test("employee signup, logout, account isolation, access removal and name and number checks",async()=>{
 const {access,update,sql}=setup();
 assert.ok(await update(staff,signup));
 const user=await access(staff);
 assert.equal(user!.role,"employees");
 assert.ok(!permitted(user!,"owner")&&!permitted(user!,"orders"));
 assert.equal(await access({...staff,subject:"someone-else"}),null);
 assert.equal(await update({...staff,subject:"someone-else"},signup),false);
 assert.equal(await access({...staff,email:"other@example.test"}),null);
 assert.ok(await update(staff,{action:"logout"}));
 assert.equal(await access(staff),null);
 for(const patch of [{role:"owner"},{phone:"1234567880"},{name:"Wrong"}]){
  assert.equal(await update(staff,{...login,...patch}),false);
  assert.equal(await access(staff),null);
 }
 assert.ok(await update(staff,login));
 assert.equal((await access(staff))!.subject,staff.subject);
 sql.exec("DELETE FROM staff");
 assert.equal(await access(staff),null);
 assert.equal(await update(staff,signup),false);
 assert.equal(await update(staff,login),false);
 sql.close();
});
test("previously assigned staff keep their department and personal records",async()=>{
 const {access,update,sql}=setup();
 sql.prepare("INSERT INTO staff(owner,email,name,area) VALUES(?,?,?,?)").run(staff.owner,staff.email,"Test User","packing");
 assert.ok(await update(staff,login));
 const person=await access(staff);
 assert.equal(person!.role,"packing");
 assert.ok(permitted(person!,"employees"));
 assert.ok(!permitted(person!,"stitching"));
 sql.close();
});
test("other work is saved under the signed-in name and its description is searchable and exported",async()=>{
 const {access,update,sql}=setup();
 await update(staff,signup);
 await update(owner,{...signup,role:"owner",name:"Test Owner"});
 const at="2026-12-27T10:20:00.000Z",base:Book={revision:3,entries:[],samples:false};
 const row:Work={kind:"Work",name:"Wrong",workType:"Other",other:"Pocket",pieces:22,id:"pocket",date:"2026-12-27"};
 for(const person of [staff]){
  const user=(await access(person))!;
  const result=plan(user,"employees",base,{type:"save",row},at)!;
  const entries=project(changeBook(base,result.mutation),"employees",user).entries as Work[];
  assert.equal(entries[0].name,user.actor);
  assert.match(result.event.description,/Other · Pocket/);
  assert.equal(workLabel(entries[0]),"Other · Pocket");
  assert.equal(filterWork(entries,"Daily",row.date,"pocket","Other").length,1);
  assert.match(csv("Work",entries),/"Other","Pocket","22"/);
 }
 sql.close();
});

test("Other can be left blank, backed up, and changed back to a standard item",async()=>{
 const {access,update,sql}=setup();
 await update(staff,signup);
 const user=(await access(staff))!;
 const at="2026-12-27T10:20:00.000Z";
 const base:Book={revision:3,entries:[],samples:false};
 const row:Work={kind:"Work",workType:"Other",pieces:1,name:"Ignored",id:"sleeve",date:"2026-12-27"};
 const saved=changeBook(base,plan(user,"employees",base,{type:"save",row},at)!.mutation);
 assert.equal(workLabel(saved.entries[0] as Work),"Other");
 const described=changeBook(saved,plan(user,"employees",saved,{type:"save",row:{...row,other:"Sleeve"}},at)!.mutation);
 const backup=backupSchema.parse({app:"Stitchbook",version:1,data:described});
 assert.equal(workLabel(backup.data.entries[0] as Work),"Other · Sleeve");
 const edited=changeBook(described,plan(user,"employees",described,{type:"save",row:{...row,workType:"Body",other:"Sleeve"}},at)!.mutation);
 assert.equal((edited.entries[0] as Work).other,undefined);
 assert.equal(filterWork(edited.entries as Work[],"Daily",row.date,"Sleeve","").length,0);
 sql.close();
});

test("the owner can delete a registered account, keep work and later assign a fresh account",async()=>{
 const {db,update,sql,access}=setup();
 assert.ok(await update(owner,{...signup,role:"owner",name:"Manager"}));
 assert.ok(await update(staff,signup));
 const manager=(await access(owner))!,emp=(await access(staff))!;
 const directory=()=>teamDirectory(db,manager);
 const today=nowDay();
 sql.prepare("INSERT INTO entries (owner,id,position,data) VALUES(?,?,?,?)").run("a","work",1,JSON.stringify({id:"work",kind:"Work",name:signup.name,workerId:staff.subject,workType:"Body",pieces:27,date:today}));
 const [record]=await directory();
 assert.equal(record.todayPieces,27);assert.equal(record.lastWork,today);
 const member={name:signup.name,email:staff.email,area:"packing" as const};
 assert.ok((await saveMember(db,manager,member,{...blankContact,job:"Tailor"},record.registration)).ok);
 assert.equal((await directory())[0].job,"Tailor");
 assert.equal((await access(staff))!.role,"packing");
 const del={email:staff.email,registration:record.registration!,confirm:true};
 assert.ok(!(await deleteMember(db,emp,del)).ok);
 assert.ok(!(await deleteMember(db,manager,{...del,email:owner.email})).ok);
 assert.ok(!(await deleteMember(db,manager,{...del,confirm:false})).ok);
 sql.exec("DELETE FROM staff");
 assert.equal((await directory())[0].area,null);
 assert.ok((await deleteMember(db,manager,del)).ok);
 assert.equal(await access(staff),null);
 assert.equal((await directory()).length,0);
 assert.equal((sql.prepare("SELECT * FROM employee_details").all()).length,0);
 assert.equal((sql.prepare("SELECT * FROM entries").all()).length,1);
 assert.ok(!await update(staff,signup));
 assert.ok((await saveMember(db,manager,member,blankContact,null)).ok);
 assert.ok(await update(staff,signup));
 assert.notEqual((await access(staff))!.workId,staff.subject);
 assert.equal((await directory())[0].totalPieces,0);
 assert.ok(!(await deleteMember(db,manager,del)).ok);
 assert.ok(await access(staff));
 sql.close();
});
test("self-deletion requires a logged-in account, the matching phone and confirmation",async()=>{
 const {update,access,sql}=setup();
 assert.ok(await update(staff,signup));
 assert.ok(await update(owner,{...signup,role:"owner"}));
 const del={action:"delete",phone:signup.phone,confirm:true};
 assert.ok(!await update(staff,{...del,confirm:false}));
 assert.ok(!await update(staff,{...del,phone:"8765432100"}));
 assert.ok(!await update(staff,{...del,email:owner.email}));
 assert.ok(await update(staff,del));
 assert.ok(!await access(staff));
 assert.ok(await access(owner));
 assert.ok(await update(owner,del));
 assert.equal(await access(owner),null);
 assert.ok(!await update(staff,{...signup,role:"owner"}));
 assert.ok(await update(owner,{...signup,role:"owner"}));
 sql.close();
});
