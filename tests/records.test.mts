import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {write} from "../db/write";
import {examples,late,low,fabric,byWorker,range,movePeriod,backupSchema,requestSchema,csv,changeBook,validDate,type Row} from "../app/model";
const day="2026-12-23",book=examples(day),orders=book.entries.filter(e=>e.kind==="Orders");
test("Indian dates and late orders",()=>{
 assert.equal(orders.filter(o=>late(o,day)).length,2);
 assert.equal(late({...orders[0],stage:"Delivered"},day),false);
 assert.equal(late({...orders[0],due:day},day),false);
 assert.equal(validDate("2025-02-29"),false);
});
test("fractional fabric and waste",()=>{
 assert.deepEqual(fabric({pieces:140,per:1.25,waste:5}),{base:175,extra:8.75,total:183.75});
 assert.deepEqual(fabric({pieces:3,per:1.1,waste:0}),{base:3.3,extra:0,total:3.3});
});
test("day, week and month boundaries",()=>{
 assert.deepEqual(range(day,"Daily"),[day,day]);
 assert.deepEqual(range(day,"Weekly"),["2026-12-21","2026-12-27"]);
 assert.deepEqual(range("2027-01-03","Weekly"),["2026-12-28","2027-01-03"]);
 assert.deepEqual(range("2024-02-29","Monthly"),["2024-02-01","2024-02-29"]);
 assert.equal(movePeriod("2026-12-31","Monthly",1),"2027-01-01");
});
test("piece rates and worker totals in paise",()=>{
 const first={kind:"Wages" as const,name:"Asha K",id:"one",rate:12.25,pieces:60,date:day};
 const second={...first,id:"two",name:" asha   k ",pieces:25};
 assert.deepEqual(byWorker([first,second]),[{name:first.name,count:2,pieces:85,paise:104125}]);
 assert.match(csv("Wages",[first,second]),/306\.25/);
});
test("stock at threshold and invalid amounts",()=>{
 const s=book.entries.find(e=>e.kind==="Stock")!;
 assert.equal(low({...s,qty:s.minimum}),true);assert.equal(low({...s,qty:59.25}),false);
 assert.equal(requestSchema.safeParse({revision:9,change:{type:"save",row:{...s,qty:-1}}}).success,false);
});
test("backup, deletion, restore, edit, isolation, and stale edit protection",async()=>{
 const sql=new DatabaseSync(":memory:");
 for(const f of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+f,"utf8"));
 const db={prepare:(q:string)=>({bind:(...args:(string|number|null)[])=>()=>({meta:sql.prepare(q).run(...args)})}),batch:(tx:(()=>unknown)[])=>{
  sql.exec("BEGIN");try{const results=tx.map(x=>x());sql.exec("COMMIT");return results}catch(err){sql.exec("ROLLBACK");throw err}
 }} as unknown as D1Database;
 const rows=(owner="a")=>sql.prepare("SELECT data FROM entries WHERE owner=? ORDER BY position DESC").all(owner).map(e=>JSON.parse(String(e.data)));
 const data={samples:false,entries:book.entries};
 const json=JSON.stringify({app:"Stitchbook",version:1,data});
 const parsed=backupSchema.parse(JSON.parse(json));
 assert.equal(backupSchema.safeParse({app:"Stitchbook",version:1,data:{...data,entries:[orders[0],orders[0]]}}).success,false);
 assert.equal(await write(db,"a",0,{type:"replace",data}),true);
 assert.equal(await write(db,"b",0,{type:"replace",data}),true);
 assert.equal(await write(db,"a",1,{type:"delete",id:orders[0].id}),true);
 assert.deepEqual(rows(),changeBook(book,{type:"delete",id:orders[0].id}).entries);
 assert.equal(await write(db,"a",2,{type:"save",row:{...orders[1],pieces:999}}),true);
 assert.equal(rows()[0].pieces,999);
 assert.equal(await write(db,"a",2,{type:"replace",data:parsed.data}),false);
 assert.equal(rows()[0].pieces,999);assert.deepEqual(rows("b"),book.entries);
 assert.equal(await write(db,"a",3,{type:"replace",data:parsed.data}),true);
 assert.deepEqual(rows(),book.entries);
 const large:Row[]=Array.from({length:1200},(_,i)=>({...orders[0],id:"id"+i}));
 await write(db,"a",4,{type:"replace",data:{samples:false,entries:large}});
 assert.deepEqual(rows(),large);
 await write(db,"a",5,{type:"replace",data:{samples:false,entries:[]}});
 assert.deepEqual(rows(),[]);
 sql.close();
});
