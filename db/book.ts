import {env} from "cloudflare:workers";
import {headers} from "next/headers";
import {examples,nowDay,type Book,type EventRow,type Row} from "../app/model";
import {activeAccess,loadAccount} from "./accounts";

export async function currentAccount(){
 const req=await headers();
 const local=process.env.NODE_ENV==="development";
 const who=req.get("oai-authenticated-user-id")||(local?"local-preview":null);
 if(!who)return null;
 const email=(req.get("oai-authenticated-user-email")||(local?"owner@example.test":"")).trim().toLowerCase();
 // The original private site has exactly one production book. No staff account can create a second book.
 const db=env.DB!;
 const {results}=await db.prepare("SELECT owner FROM books LIMIT 2").all<{owner:string}>();
 if(results.length>1)return null;
 const owner=results[0]?.owner||(local?"local-preview":null);
 if(!owner)return null;
 if(!email&&who!==owner)return null;
 return loadAccount(db,{owner,subject:who,email});
}
export async function access(){
 const a=await currentAccount();
 return a?activeAccess(a):null;
}
export async function readBook(owner:string,history=false):Promise<Book>{
 const db=env.DB!;
 const statements=[
  db.prepare("SELECT revision,samples FROM books WHERE owner=?").bind(owner),
  db.prepare("SELECT data FROM entries WHERE owner=? ORDER BY position DESC").bind(owner)
 ];
 if(history)statements.push(db.prepare("SELECT revision,actor,description,area,at FROM activity WHERE owner=? ORDER BY revision DESC LIMIT 80").bind(owner));
 const [meta,rows,events]=await db.batch<Record<string,unknown>>(statements);
 if(!meta.results.length)return examples(nowDay());
 return {revision:Number(meta.results[0].revision),samples:!!meta.results[0].samples,entries:rows.results.map(r=>JSON.parse(String(r.data)) as Row),events:events?.results as EventRow[]|undefined};
}
