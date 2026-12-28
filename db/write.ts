import type {EventRow} from "../app/model";
import type {Mutation} from "./policy";
// The revision comparison shares one atomic D1 transaction with all changes, including backup restore.
export async function write(db:D1Database,owner:string,revision:number,c:Mutation,event?:EventRow){
 const tx:D1PreparedStatement[]=[];
 const guard="EXISTS(SELECT 1 FROM books WHERE owner=? AND revision=?)";
 if(!revision)tx.push(db.prepare("INSERT INTO books(owner,revision,samples) VALUES(?,0,1) ON CONFLICT DO NOTHING").bind(owner));
 if(c.type==="replace"){
  tx.push(db.prepare("DELETE FROM entries WHERE owner=? AND "+guard).bind(owner,owner,revision));
  const list=c.data.entries;
  for(let i=0;i<list.length;i+=500){
   tx.push(db.prepare("INSERT INTO entries(owner,id,position,data) SELECT ?,json_extract(value,'$.id'),?-CAST(key AS INTEGER),value FROM json_each(?) WHERE "+guard).bind(owner,list.length-i,JSON.stringify(list.slice(i,i+500)),owner,revision));
  }
 }else if(c.type==="delete"){
  tx.push(db.prepare("DELETE FROM entries WHERE owner=? AND id=? AND "+guard).bind(owner,c.id,owner,revision));
 }else{
  tx.push(db.prepare("INSERT INTO entries(owner,id,position,data) SELECT ?,?,COALESCE((SELECT MAX(position)+1 FROM entries WHERE owner=?),1),? WHERE "+guard+" ON CONFLICT(owner,id) DO UPDATE SET data=excluded.data").bind(owner,c.row.id,owner,JSON.stringify(c.row),owner,revision));
 }
 if(event)tx.push(db.prepare("INSERT INTO activity(owner,revision,actor,area,description,at) SELECT ?,?,?,?,?,? WHERE "+guard)
  .bind(owner,event.revision,event.actor,event.area,event.description,event.at,owner,revision));
 tx.push(db.prepare("UPDATE books SET revision=revision+1,samples=COALESCE(?,samples) WHERE owner=? AND revision=?").bind(c.type==="replace"?Number(c.data.samples):null,owner,revision));
 const results=await db.batch(tx);
 return results[results.length-1].meta.changes===1;
}
