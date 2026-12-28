import {env} from "cloudflare:workers";
import {access} from "../../../db/book";
import {deleteMember,teamDirectory,saveMember} from "../../../db/accounts";
import {staffSchema,contactSchema} from "../../model";
import {z} from "zod";
export const dynamic="force-dynamic";
const email=staffSchema.shape.email;
const action=z.discriminatedUnion("type",[
 z.object({type:z.literal("add"),member:staffSchema,contact:contactSchema,registration:z.string().min(1).max(80).nullable()}),
 z.object({type:z.literal("remove"),email}),
 z.object({type:z.literal("delete"),email,registration:z.string().min(1).max(80),confirm:z.literal(true)}).strict()
]);
function send(data:unknown,status=200){return Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}})}
const denied=()=>send({error:"Only the owner can manage access."},403);
export async function GET(){
 try{
  const user=await access();
  if(user?.role!=="owner")return denied();
  return send({members:await teamDirectory(env.DB!,user)});
 }catch{return send({error:"Could not load the team. Please try again."},503)}
}
export async function POST(req:Request){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json"||req.headers.get("sec-fetch-site")==="cross-site")return denied();
 try{
  const user=await access();
  if(user?.role!=="owner")return denied();
  const valid=action.safeParse(await req.json().catch(()=>null));
  if(!valid.success)return send({error:"Check the team details and try again."},400);
  const input=valid.data,db=env.DB!;
  if(input.type==="delete"){
   const result=await deleteMember(db,user,input);
   if(!result.ok)return send(result,409);
   return send(result);
  }
  if(input.type==="add"){
   const saved=await saveMember(db,user,input.member,input.contact,input.registration);
   if(!saved.ok)return send(saved,409);
  }else{
   if(input.email===user.email)return denied();
   await db.batch([
    db.prepare("DELETE FROM employee_details WHERE owner=? AND email=? AND NOT EXISTS (SELECT 1 FROM profiles WHERE owner=? AND email=?)").bind(user.owner,input.email,user.owner,input.email),
    db.prepare("DELETE FROM staff WHERE owner=? AND email=?").bind(user.owner,input.email),
    db.prepare("UPDATE profiles SET remembered=0 WHERE owner=? AND email=? AND subject<>owner").bind(user.owner,input.email)
   ]);
  }
  return send({members:await teamDirectory(db,user)});
 }catch{return send({error:"Could not confirm the change. Reopen Employee details to check."},503)}
}
