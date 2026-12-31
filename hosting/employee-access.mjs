import {createHash,randomBytes,randomInt,randomUUID} from "node:crypto";
import {z} from "zod";
import {key,workAreas} from "../app/model";
import {activeAccess,loadAccount,normalizePhone,teamDirectory,updateAccount,verifyValue} from "../db/accounts";
import {openDatabase} from "./runtime.mjs";

export const cookieName="__Host-stitchbook-employee";
const oneDay=86400000;
const sessionDays=365;
const digest=(kind,secret)=>createHash("sha256").update("stitchbook:"+kind+":"+secret).digest("hex");
const result=(data,status=200)=>Response.json(data,{status,headers:{
  "Cache-Control":"private, no-store","Netlify-CDN-Cache-Control":"no-store","X-Content-Type-Options":"nosniff"
}});
const invalid=()=>result({error:"Check your name, phone and code. Ask your owner for a new code if needed."},400);
const failed=message=>result({error:message},400);
const staffBody=z.object({
  name:z.string().trim().min(1).max(80),phone:z.string().trim().max(36),
  code:z.string().max(24).transform(value=>value.replace(/[ -]/g,"")).pipe(z.string().regex(/^\d{12}$/))
}).strict();
const cookie=(value,age)=>cookieName+"="+value+"; Path=/; Max-Age="+age+"; HttpOnly; Secure; SameSite=Lax";
export const clearEmployeeCookie=()=>cookie("",0);
export function sessionDigest(request){
 const token=(request.headers.get("cookie")||"").split(";").map(c=>c.trim()).find(c=>c.startsWith(cookieName+"="))?.slice(cookieName.length+1);
 return /^[A-Za-z0-9_-]{43}$/.test(token||"")?digest("session",token):null;
}
function assigned(data,email){
 if(!email || email===data.ownerEmail)return null;
 const member=data.rows.staff.find(m=>m.email===email);
 if(!member||!workAreas.includes(member.area))return null;
 const contact=data.rows.employee_details.find(c=>c.email===email);
 const phone=contact?.phone&&normalizePhone(contact.phone);
 if(!phone)return null;
 const profile=data.rows.profiles.find(p=>p.email===email);
 if(profile?.subject===data.rows.books[0].owner)return null;
 return {member,phone,profile};
}
export function employeeFromSession(data,hash){
 const session=data.staffSessions?.find(s=>s.hash===hash&&s.expires>Date.now());
 if(!session)return null;
 const profile=assigned(data,session.email)?.profile;
 if(!profile?.remembered||profile.subject!==session.subject)return null;
 return {email:session.email,subject:session.subject};
}

// Keep the plain code only in the response to the signed-in owner.
export async function issueCode(database,identity,data,request){
 const owner=activeAccess(await loadAccount(database.db,identity));
 if(!owner||owner.subject!==owner.owner||owner.role!=="owner")return result({error:"Only the owner can give an employee a code."},403);
 const directory=await teamDirectory(database.db,owner);
 const member=directory.find(m=>m.email===request?.email);
 if(!member?.area||member.registration!==request.registration)return failed("Reopen Employee details to check this assignment.");
 if(!assigned(data,member.email))return failed("Edit the employee and add a valid phone number first.");
 const now=Date.now();
 const invites=(data.staffCodes||[]).filter(i=>i.email!==member.email&&i.expires>now);
 let code,hash;
 do{
  code=String(randomInt(1000000000000)).padStart(12,"0");
  hash=digest("code",code);
 }while(invites.some(i=>i.hash===hash));
 const expires=now+oneDay;
 data.staffCodes=[...invites,{email:member.email,hash,expires}];
 return result({members:directory,invite:{name:member.name,area:member.area,code,expires}});
}

// A change to the assignment cannot revive an old code or a signed-out phone.
export function pruneAccess(data,oldRows,changedEmail){
 const now=Date.now();
 const unchanged=email=>{
  const after=assigned(data,email);
  const before=assigned({...data,rows:oldRows},email);
  return before&&after&&before.phone===after.phone&&before.member.area===after.member.area;
 };
 if(data.staffCodes)data.staffCodes=data.staffCodes.filter(i=>i.expires>now&&i.email!==changedEmail&&unchanged(i.email));
 if(data.staffSessions)data.staffSessions=data.staffSessions.filter(s=>{
  const p=assigned(data,s.email)?.profile;
  return s.expires>now&&p?.remembered&&p.subject===s.subject&&unchanged(s.email);
 });
}

export async function redeemCode(request,{store,polls,storageKey}){
 try{
  if(request.method!=="POST"||request.headers.get("origin")!==new URL(request.url).origin||
     request.headers.get("sec-fetch-site")==="cross-site"||request.headers.get("content-type")?.split(";")[0]!=="application/json")
   return result({error:"Use the employee sign-in page."},403);
  if(Number(request.headers.get("content-length"))>2048)return invalid();
  const raw=await request.text();
  if(raw.length>2048)return invalid();
  let payload;
  try{payload=JSON.parse(raw)}catch{return invalid()}
  const parsed=staffBody.safeParse(payload);
  if(!parsed.success)return invalid();
  const {code,name,phone}=parsed.data;
  const number=normalizePhone(phone);
  if(!number)return invalid();
  const saved=await store.getWithMetadata(storageKey,{type:"json"});
  if(!saved?.etag||!saved.data?.ready||saved.data.version!==1)return invalid();
  const data=saved.data,now=Date.now();
  const hash=digest("code",code);
  const invite=data.staffCodes?.find(i=>i.hash===hash&&i.expires>now);
  if(!invite)return invalid();
  const email=invite.email;
  const staff=assigned(data,email);
  if(!staff||number!==staff.phone||key(name)!==key(staff.member.name))return invalid();
  const {profile,member}=staff;
  const owner=data.rows.books[0].owner;
  const subject=profile?.subject??("employee-"+randomUUID());
  if(subject===owner||data.rows.removed_accounts.some(row=>row.subject===subject))return invalid();
  const database=openDatabase(data.rows);
  try{
   const account=await loadAccount(database.db,{owner,email,subject});
   if(!account.member||account.removed)return invalid();
   if(!profile){
    const registered=await updateAccount(database.db,account,{action:"signup",role:"employee",name:member.name,phone:number});
    if(!registered.ok)return invalid();
   }else{
    // The owner may have corrected the contact number since the last login.
    // The code is bound to that current contact and cannot target the owner.
    const check=await verifyValue(number,randomUUID());
    const updated=database.db.prepare("UPDATE profiles SET phone_check=?,remembered=1 WHERE owner=? AND email=? AND subject=? AND subject<>owner")
      .bind(check,owner,email,subject).run();
    if(updated.meta.changes!==1)return invalid();
   }
   const active=activeAccess(await loadAccount(database.db,{owner,email,subject}));
   if(!active||active.role!==member.area||active.role==="owner")return invalid();
   data.rows=database.dump();
  }finally{database.close();}
  const token=randomBytes(32).toString("base64url");
  data.staffCodes=data.staffCodes.filter(i=>i.email!==email&&i.expires>now);
  data.staffSessions=[...(data.staffSessions||[]).filter(s=>s.email!==email&&s.expires>now),
    {email,subject,hash:digest("session",token),expires:now+sessionDays*oneDay}];
  // The consumed code, profile and session are one conditional Postgres write.
  const write=await store.setJSON(storageKey,data,{onlyIfMatch:saved.etag});
  if(!write.modified)return result({error:"The shop changed. Try the code again."},409);
  await polls?.invalidate();
  const response=result({ok:true,area:member.area});
  response.headers.set("Set-Cookie",cookie(token,sessionDays*86400));
  return response;
 }catch{
  return result({error:"Could not complete sign-in. Check your connection and reopen Stitchbook."},503);
 }
}
