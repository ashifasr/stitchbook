// Run only from a trusted checkout. Read exactly one message from stdin.
// Only the sealed package, aggregate counts and verification digests leave this process.
import {createInterface} from "node:readline";
import {createHash} from "node:crypto";
import {CompactEncrypt,importJWK} from "jose";
import {stage} from "./compiled/server.mjs";
const hash=data=>createHash("sha256").update(JSON.stringify(data)).digest("hex");
try{
 for await(const line of createInterface({input:process.stdin})){
  const {target,ownerId,recipient,rows}=JSON.parse(line);
  if(target!=="https://stitchbook-unit.netlify.app"||!ownerId)throw Error();
  const snapshot=stage(rows);
  snapshot.links=[{id:ownerId,email:snapshot.ownerEmail,subject:snapshot.rows.books[0].owner}];
  const key=await importJWK(JSON.parse(Buffer.from(recipient,"base64url").toString("utf8")),"RSA-OAEP-256");
  const data={purpose:"Stitchbook shop transfer",target,ownerId,rows};
  const payload=await new CompactEncrypt(Buffer.from(JSON.stringify(data))).setProtectedHeader({alg:"RSA-OAEP-256",enc:"A256GCM"}).encrypt(key);
  const result={payload,staged:hash(snapshot),live:hash({...snapshot,ready:true})};
  process.stdout.write(JSON.stringify(result)+"\n");
  break;
 }
}catch{console.error("Could not prepare transfer.");process.exitCode=1}
finally{process.stdin.destroy()}
