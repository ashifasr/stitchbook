import {env} from "cloudflare:workers";
import {access,readBook} from "../../../db/book";
import {permitted,project,plan} from "../../../db/policy";
import {write} from "../../../db/write";
import {areas,requestSchema,changeBook,type Area} from "../../model";
export const dynamic="force-dynamic";
function send(data:unknown,status=200){return Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}})}
function selected(req:Request){
 const area=new URL(req.url).searchParams.get("area") as Area;
 return areas.includes(area)?area:null;
}
const denied=()=>send({error:"This account does not have access to this app. Check with the owner."},403);
const stale=()=>send({error:"The records were updated elsewhere. Check the latest values and try again."},409);
export async function GET(req:Request){
 try{
  const user=await access(),area=selected(req);
  if(!user||!area||!permitted(user,area))return denied();
  const known=new URL(req.url).searchParams.get("revision");
  if(known!==null){
   const rev=await env.DB!.prepare("SELECT revision FROM books WHERE owner=?").bind(user.owner).first<number>("revision");
   if(String(rev??0)===known)return send({unchanged:true});
  }
  return send(project(await readBook(user.owner,area==="owner"),area,user));
 }catch{return send({error:"Could not read records. Try again."},503)}
}
export async function POST(req:Request){
 if(!req.headers.get("content-type")?.startsWith("application/json")||req.headers.get("sec-fetch-site")==="cross-site")return denied();
 try{
  const user=await access(),area=selected(req);
  if(!user||!area||!permitted(user,area))return denied();
  const data=requestSchema.safeParse(await req.json().catch(()=>null));
  if(!data.success)return send({error:"Check the names, dates and numbers, then try again."},400);
  const {revision,change}=data.data;
  const book=await readBook(user.owner,area==="owner");
  if(revision!==book.revision)return stale();
  const update=plan(user,area,book,change,new Date().toISOString());
  if(!update)return send({error:area==="employees"?"Check the work date and your access to this entry.":"This change is not available in this app. Check the order stage."},422);
  const {mutation,event}=update;
  if(!await write(env.DB!,user.owner,revision,mutation,event))return stale();
  const next=changeBook(book,mutation);
  next.events=[event,...book.events||[]].slice(0,80);
  return send(project(next,area,user));
 }catch{return send({error:"Unable to save. Please try again."},503)}
}
