import {getDatabase} from "@netlify/database";
import {randomUUID,createHash} from "node:crypto";

// All authoritative data lives in Postgres. Each write is a single conditional
// statement so concurrent workers cannot overwrite a newer version.
export function workspaceStore(provide=getDatabase){
  return {
    async getWithMetadata(key){
      const {sql}=provide();
      const [row]=await sql`SELECT generation::text AS tag, document::text AS body
        FROM stitchbook_workspace WHERE unit_key=${key}`;
      return row?{etag:row.tag,data:JSON.parse(row.body)}:null;
    },
    async setJSON(key,value,condition){
      const {sql}=provide();
      const body=JSON.stringify(value);
      let result;
      if(condition.onlyIfNew){
        result=await sql`INSERT INTO stitchbook_workspace(unit_key,document)
          VALUES(${key},${body}::json)
          ON CONFLICT (unit_key) DO NOTHING RETURNING generation::text AS tag`;
      }else if(condition.onlyIfMatch){
        result=await sql`UPDATE stitchbook_workspace SET generation=generation+1,
          updated_at=CURRENT_TIMESTAMP,document=${body}::json
          WHERE unit_key=${key} AND generation=${condition.onlyIfMatch}::bigint
          RETURNING generation::text AS tag`;
      }else throw Error("A version is required to save.");
      return {modified:result.length===1,etag:result[0]?.tag};
    }
  };
}

// Dashboard polls can answer only 'unchanged' from this short-lived cache.
// No names, phone numbers, membership list, entries or sessions are cached.
// New screens, changed revisions, manual refreshes and writes always use SQL.
const tagFor=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function pollingCache(provide){
  return {
    async invalidate(){
      try{await provide().set("generation",randomUUID());}
      catch{console.warn("Refresh cache unavailable after save");}
    },
    async begin(user,area,revision){
      if(!area||!/^\d+$/.test(revision??""))return null;
      try{
        const cache=provide();
        const generation=await cache.get("generation");
        const key=tagFor([user.id,user.email,area]);
        const tag=tagFor([generation,revision]);
        const previous=await cache.get(key,{type:"json"});
        return {
          hit:previous?.tag===tag && previous.until>Date.now(),
          async remember(){
            try{await cache.setJSON(key,{tag,until:Date.now()+30*60*1000});}
            catch{console.warn("Refresh cache skipped");}
          }
        };
      }catch{return null;}
    }
  };
}
