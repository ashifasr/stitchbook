import {randomUUID} from "node:crypto";
import {sessionDigest,employeeFromSession,issueLink,pruneAccess,redeemLink,clearEmployeeCookie} from "./employee-access.mjs";
import {openDatabase,inRequest} from "./runtime.mjs";
import {currentAccount,readBook} from "../db/book";
import {activeAccess} from "../db/accounts";
import {permitted,project} from "../db/policy";
import {areas,nowDay} from "../app/model";
import * as book from "../app/api/book/route";
import * as account from "../app/api/account/route";
import * as team from "../app/api/team/route";

export const storageKey="unit-v1";
export const employeeAccess=(request,dependencies)=>redeemLink(request,{...dependencies,storageKey});
const routes={book,account,team};
const loginRequired=()=>json({signIn:true,error:"Open Stitchbook to continue."},403);
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(status,error)=>json({error},status);
const denied=()=>fail(403,"You do not have access to this page.");
const stale=()=>fail(409,"Someone else saved first. Refresh the page and try again.");
const waiting=()=>fail(503,"The shop is temporarily unavailable. Try again in a moment.");
export function validateSnapshot(rows){
  const database=openDatabase(rows);
  try{
    return JSON.parse(JSON.stringify(database.dump()));
  }finally{database.close();}
}

async function screen(request){
  const area=new URL(request.url).searchParams.get("area")||"";
  if(area&&!areas.includes(area))return fail(404,"Unknown workspace.");
  const a=await currentAccount();
  if(!a)return denied();
  const owner=a.subject===a.owner;
  if(area==="employees"&&owner)return json({mode:"restricted"});
  const user=activeAccess(a);
  if(!user){
    if(!owner&&!a.member)return json({mode:"unassigned",removed:a.removed});
    return json({mode:"profile",owner,existing:!!a.profile,removed:a.removed,invited:!!a.member});
  }
  if(!area&&!owner||area&&!permitted(user,area))return json({mode:"assigned",role:user.role});
  const data=await readBook(user.owner,area==="owner");
  return json({mode:"app",actor:user.actor,role:user.role,day:nowDay(),book:project(data,area||"owner",user)});
}

async function handle(request,{store,verifiedUser,polls}){
  const url=new URL(request.url),method=request.method;
  const endpoint=url.pathname.match(/^\/api\/(screen|account|book|team|staff-link)\/?$/)?.[1];
  if(!endpoint)return fail(404,"Not found");
  if(method==="POST"){
    if(request.headers.get("content-type")?.split(";")[0]!=="application/json" ||
       request.headers.get("origin")!==url.origin ||
       request.headers.get("sec-fetch-site")==="cross-site")return denied();
    if(Number(request.headers.get("content-length"))>4500000)return fail(413,"That file is too large.");

  }else if(method!=="GET")return fail(405,"Unsupported method.");
  if(endpoint==="screen"?method!=="GET":endpoint==="staff-link"?method!=="POST":!routes[endpoint]?.[method])return fail(405,"Unsupported method.");
  const user=await verifiedUser();
  // A team identity always takes precedence, even if an employee cookie exists.
  if(user&&(!user.id||user.team!==true))return denied();
  const session=user?null:sessionDigest(request);
  if(!user&&!session)return loginRequired();
  if(!user&&(endpoint==="team"||endpoint==="staff-link"))return denied();
  const requested=url.searchParams.get("revision");
  const poll=method==="GET"&&endpoint==="book"&&requested!==null?
    await polls?.begin(user||{id:session},url.searchParams.get("area"),requested):null;
  if(poll?.hit)return json({unchanged:true});
  const current=await store.getWithMetadata(storageKey,{type:"json"});
  if(!current?.data?.ready || current.data.version!==1 || !current.etag)return waiting();
  const data=current.data;
  const {rows,links}=data,owner=rows.books[0].owner;
  let email,subject,link;
  if(user){
    link=links.find(l=>l.id===user.id);
    email=user.email?.trim().toLowerCase()||link?.email;
    if(!email||email.endsWith("@staff.invalid"))return denied();
    if(link&&link.email!==email||links.some(l=>l.email===email&&l.id!==user.id))return denied();
    const prior=rows.profiles.find(p=>p.email===email);
    subject=link?.subject??(email===data.ownerEmail?owner:prior?.subject??"netlify-"+user.id);
    if((subject===owner)!==(email===data.ownerEmail))return denied();
    if(!link&&prior?.remembered)return denied();
  }else{
    const staff=employeeFromSession(data,session);
    if(!staff||staff.subject===owner){
      const response=loginRequired();
      response.headers.set("Set-Cookie",clearEmployeeCookie());
      return response;
    }
    ({email,subject}=staff);
  }
  const identity={owner,email,subject};
  if((endpoint==="team"||endpoint==="staff-link")&&subject!==owner)return denied();
  const database=openDatabase(rows);
  try{
    let body=null;
    if(method==="POST"&&endpoint!=="book"){
      body=await request.clone().json().catch(()=>null);
      if(!body||typeof body!=="object")return fail(400,"Check your details and try again.");
      if(endpoint==="account"&&!user&&!["delete","logout"].includes(body.action))return denied();
      if(endpoint==="team"&&body.issueCode===true)return fail(409,"Refresh Stitchbook to create a private link.");
      // A phone-only employee uses an opaque directory key, never their phone
      // as an address. It is not an email login or a privileged identity.
      if(endpoint==="team"&&body.type==="add"&&body.member?.email===""&&body.registration===null){
        body.member.email="staff-"+randomUUID()+"@staff.invalid";
        const headers=new Headers(request.headers);
        headers.delete("content-length");
        request=new Request(request.url,{method,headers,body:JSON.stringify(body)});
      }
    }
    const res=await inRequest(database.db,identity,async()=>{
      if(endpoint==="screen")return screen(request);
      if(endpoint==="staff-link")return issueLink(database,identity,data,body);
      if(endpoint==="account"&&subject!==owner&&!rows.staff.some(m=>m.email===email))return denied();
      return routes[endpoint][method](request);
    });
    if(res.ok&&poll&&requested===String(rows.books[0].revision))await poll.remember();
    if(!res.ok||method!=="POST")return res;
    const next=database.dump();
    if(user&&!link&&next.profiles.some(p=>p.subject===subject&&p.remembered))links.push({email,subject,id:user.id});
    data.rows=next;
    let response=res;
    if(endpoint==="team"||endpoint==="account"){
      const changed=endpoint==="team"?body.member?.email??body.email:email;
      pruneAccess(data,rows,changed);
      if(endpoint==="team"&&body.type==="add"&&body.issueLink===true){
        response=await issueLink(database,identity,data,{email:body.member.email.trim().toLowerCase(),registration:body.registration});
        if(!response.ok)return response;
      }
      if(endpoint==="account"&&!user)response.headers.set("Set-Cookie",clearEmployeeCookie());
    }
    const write=await store.setJSON(storageKey,data,{onlyIfMatch:current.etag});
    if(!write.modified)return stale();
    await polls?.invalidate();
    return response;
  }finally{database.close();}
}

export async function api(request,dependencies){
  try{
    const response=await handle(request,dependencies);
    response.headers.set("Netlify-CDN-Cache-Control","no-store");
    response.headers.set("Cache-Control","private, no-store");
    response.headers.set("X-Content-Type-Options","nosniff");
    return response;
  }catch(error){
    const category=/^[A-Z0-9]{5}$/.test(error?.code||"")?error.code:"internal";
    console.error("Stitchbook API failed",category);
    return fail(503,"Could not confirm the change. Reload your records before trying again.");
  }
}
