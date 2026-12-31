import { AsyncLocalStorage } from "node:async_hooks";
import { DatabaseSync } from "node:sqlite";
import { backupSchema } from "../app/model";

// No request headers are forwarded. The current identity is created only after
// verification of the Netlify identity or the server-side employee session.
const scope = new AsyncLocalStorage();
export const env = {get DB(){return scope.getStore().db;}};
export function headers(){
  const {subject,email}=scope.getStore().identity;
  return new Headers({"oai-authenticated-user-id":subject,"oai-authenticated-user-email":email});
}
export function inRequest(db,identity,handler){return scope.run({db,identity},handler);}

export const tables = ["activity","books","employee_details","entries","profiles","removed_accounts","staff"];
const invalid=()=>{throw Error("Invalid Stitchbook database");};
export function openDatabase(rows){
  const sql = new DatabaseSync(":memory:");
  const fields={};
  try{
    sql.exec(__SCHEMA_SQL__);
    if(!rows || Object.keys(rows).length!==tables.length || rows.books?.length!==1) invalid();
    const owner=rows.books[0].owner;
    if(!owner) invalid();
    for(const name of tables){
      if(!Array.isArray(rows[name])) invalid();
      const columns = fields[name] = sql.prepare("PRAGMA table_info("+name+")").all().map(f=>f.name);
      const insert=sql.prepare("INSERT INTO "+name+" VALUES ("+columns.map(()=>"?").join(",")+")");
      for(const row of rows[name]){
        if(row.owner!==owner || Object.keys(row).length!==columns.length || columns.some(key=>!Object.hasOwn(row,key)))invalid();
        insert.run(...columns.map(k=>row[k]));
      }
    }
    const entries=rows.entries.map(e=>{
      const item=JSON.parse(e.data);
      if(item.id!==e.id)invalid();
      return item;
    });
    if(!backupSchema.safeParse({app:"Stitchbook",version:1,data:{samples:!!rows.books[0].samples,entries}}).success)invalid();
  }catch(error){sql.close();throw error;}
  // Run the original application's parameterized SQL inside this request.
  // The conditional write of the whole snapshot commits every table together.
  const db={
    prepare(query){
      const stmt=sql.prepare(query);
      const bind=(...params)=>({
        run:()=>/^\s*SELECT/i.test(query)?{results:stmt.all(...params)}:{meta:stmt.run(...params)},
        first:column=>{const row=stmt.get(...params);return column?row?.[column]??null:row??null;},
        all:()=>({results:stmt.all(...params)})
      });
      return {...bind(),bind};
    },
    batch(batch){
      sql.exec("BEGIN");
      try{const results=batch.map(s=>s.run());sql.exec("COMMIT");return results;}
      catch(error){sql.exec("ROLLBACK");throw error;}
    }
  };
  return {db,close:()=>sql.close(),dump:()=>Object.fromEntries(tables.map(t=>[t,sql.prepare("SELECT * FROM "+t+" ORDER BY rowid").all()]))};
}
