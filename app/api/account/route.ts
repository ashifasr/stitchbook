import {env} from "cloudflare:workers";
import {currentAccount} from "../../../db/book";
import {updateAccount} from "../../../db/accounts";
export const dynamic="force-dynamic";
const send=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json"||req.headers.get("sec-fetch-site")==="cross-site")
  return send({error:"Open Stitchbook again and try again."},403);
 try{
  const account=await currentAccount();
  if(!account)return send({error:"Please sign in to this private site and try again."},403);
  const result=await updateAccount(env.DB!,account,await req.json().catch(()=>null));
  return send(result,result.ok?200:400);
 }catch{return send({error:"Unable to update your account. Please try again."},503)}
}
