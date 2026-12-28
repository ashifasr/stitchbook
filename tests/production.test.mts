import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {write} from "../db/write";
import {permitted,plan,project,type Access} from "../db/policy";
import {canRetry,modelInfo,modelSchema,staffSchema,backupSchema,changeBook,csv,examples,stages,workAreas,type Order,type Area,type Book} from "../app/model";
const now="2026-12-26T05:30:00Z";
const user=(role:Area):Access=>({role,owner:"one",email:"test@example.com",actor:"Staff "+role});
const order:Order={id:"oxford-test",name:"Oxford",buyer:"Sample",garment:"Shirt",kind:"Orders",pieces:210,due:"2026-12-31",stage:"Cutting"};
const model=modelSchema.parse({mar:"1 1/8",marUnit:"in",pleat:"1 1/4",pleatUnit:"cm",collar:"Cutaway+Button",stitching:"Formal",packing:"Boardless"});
const entry={...order,model};
const start:Book={samples:false,revision:1,entries:[entry]};
test("allow concurrent edits on different records only",()=>{
 const newer=changeBook(start,{type:"save",row:{...order,id:"another-order"}});
 const step={type:"step" as const,id:order.id,stage:"Stitching" as const};
 assert.ok(canRetry(start,newer,step));
 assert.ok(!canRetry(start,changeBook(start,step),step));
 assert.ok(!canRetry(start,changeBook(start,{type:"delete",id:order.id}),step));
 assert.ok(!canRetry(start,newer,{type:"replace",data:start}));
});
test("mixed units and old orders survive backup and export",()=>{
 const data={entries:[order,{...entry,id:"s2"}],samples:false};
 assert.deepEqual(backupSchema.parse(JSON.parse(JSON.stringify({app:"Stitchbook",version:1,data}))).data,data);
 assert.equal(modelInfo(model).Mar,"1 1/8 in");
 assert.equal(modelInfo(model)["Back Pleat"],"1 1/4 cm");
 assert.equal(modelSchema.safeParse({...model,mar:"1"}).success,false);
 for(const value of Object.values(modelInfo(model)))assert.ok(csv("Orders",data.entries).includes(value));
});
test("staff cannot read other roles, edit stock, see wage history or bypass stages",()=>{
 const book={...start,entries:[entry,...examples("2026-12-26").entries],events:[{area:"owner" as const,description:"Private",revision:1,actor:"Owner",at:now}]};
 for(const role of workAreas){
  const u=user(role),view=project(book,role);
  assert.ok(!view.events&&view.entries.every(r=>r.kind==="Orders"||role==="orders"&&r.kind==="Fabric"));
  assert.ok(!permitted(u,"owner")&&permitted(user("owner"),role)===(role!=="employees"));
  assert.equal(plan(u,"owner",book,{type:"delete",id:order.id},now),null);
  assert.equal(plan(u,role,book,{type:"save",row:book.entries.find(e=>e.kind==="Stock")!},now),null);
  assert.equal(plan(u,role,book,{type:"step",id:order.id,stage:"Delivered"},now),null);
  assert.equal(plan(u,role,book,{type:"replace",data:{samples:false,entries:[]}},now),null);
  assert.equal(plan(u,role,book,{type:"save",row:{...entry,stage:"Finishing"}},now),null);
 }
 assert.equal(staffSchema.safeParse({name:"A",email:"a@example.com",area:"owner"}).success,false);
 assert.ok(plan(user("owner"),"owner",book,{type:"save",row:book.entries.find(e=>e.kind==="Stock")!},now));
});
test("all stages update the owner dashboard and carry the same order and model",async()=>{
 const sql=new DatabaseSync(":memory:");
 for(const f of readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+f,"utf8"));
 const db={prepare:(q:string)=>({bind:(...args:(string|number|null)[])=>()=>({meta:sql.prepare(q).run(...args)})}),batch:(tx:(()=>unknown)[])=>{
  sql.exec("BEGIN");try{const results=tx.map(x=>x());sql.exec("COMMIT");return results}catch(err){sql.exec("ROLLBACK");throw err}
 }} as unknown as D1Database;
 let book:Book={revision:0,entries:[],samples:false};
 const roles:Area[]=["orders","orders","stitching","stitching","packing","packing"];
 for(const [index,stage] of stages.entries()){
  const role=roles[index];
  const change=plan(user(role),role,book,index?{type:"step",stage,id:order.id}:{type:"save",row:entry},now);
  assert.ok(change);
  assert.equal(await write(db,"one",book.revision,change.mutation,change.event),true);
  assert.equal(await write(db,"one",book.revision,change.mutation,change.event),false);
  book=changeBook(book,change.mutation);
  assert.equal(project(book,"orders").entries.length,1);
  assert.equal(project(book,"stitching").entries.length,Number(index===1||index===2));
  assert.equal(project(book,"packing").entries.length,Number(index>=3));
  assert.deepEqual(project(book,"owner").entries,[{...entry,stage,stageAt:now}]);
  assert.deepEqual(JSON.parse(String(sql.prepare("SELECT data FROM entries WHERE owner='one'").get()!.data)),book.entries[0]);
 }
 const events=sql.prepare("SELECT * FROM activity ORDER BY revision").all();
 assert.deepEqual(events.map(e=>e.area),roles);
 assert.equal(events.at(-1)!.actor,"Staff packing");
 assert.match(String(events.at(-1)!.description),/Delivery to Delivered/);
 assert.ok(plan(user("packing"),"packing",book,{type:"step",stage:"Delivery",id:order.id},now));
 sql.close();
});
