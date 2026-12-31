import {z} from "zod";
import {key,staffCode,staffSchema,blankContact,nowDay,type Contact,type Member,type TeamEntry} from "../app/model";
import {type Access} from "./policy";

export type Identity={owner:string,subject:string,email:string};
type Profile={name:string,email:string,phoneCheck:string,remembered:number,workId:string|null};
export type Account=Identity&{profile:Profile|null,member:Member|null,removed:boolean};
const input=z.object({
 action:z.enum(["signup","login"]),
 role:z.enum(["owner","employee"]),
 name:z.string().trim().min(1).max(80).transform(s=>s.replace(/\s+/g," ")),
 phone:z.string().trim().max(36)
});
export function normalizePhone(input:string){
 const raw=input.replace(/[\s().-]/g,"");
 if(/^\+[1-9]\d{7,14}$/.test(raw))return raw.startsWith("+91")&&raw.length!==13?null:raw;
 if(/^91\d{10}$/.test(raw))return "+"+raw;
 if(/^0?\d{10}$/.test(raw))return "+91"+raw.slice(-10);
 return null;
}
// Hosted sign-in establishes identity. Save only a salted verifier for the extra profile check.
export async function verifyValue(phone:string,salt:string){
 const bytes=new TextEncoder();
 const source=await crypto.subtle.importKey("raw",bytes.encode(phone),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:bytes.encode(salt),iterations:100000},source,256);
 return salt+"."+btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export async function loadAccount(db:D1Database,identity:Identity):Promise<Account>{
 const {owner,subject,email}=identity;
 const [profile,staff,removed]=await db.batch([
  db.prepare("SELECT name,email,phone_check AS phoneCheck,remembered,work_id AS workId FROM profiles WHERE owner=? AND subject=?").bind(owner,subject),
  db.prepare("SELECT name,email,area FROM staff WHERE owner=? AND email=?").bind(owner,email),
  db.prepare("SELECT 1 FROM removed_accounts WHERE owner=? AND subject=?").bind(owner,subject)
 ]);
 const parsed=staffSchema.safeParse(staff.results[0]);
 return {...identity,removed:!!removed.results.length,profile:(profile.results[0] as Profile|undefined)??null,member:parsed.success?parsed.data:null};
}
export function activeAccess(a:Account):Access|null{
 const {owner,subject,email,member,profile}=a;
 if(!profile?.remembered||a.removed)return null;
 if(subject===owner)return {subject,owner,email,actor:profile.name,role:"owner"};
 if(!member||!email||profile.email!==email)return null;
 return {subject,owner,email,actor:profile.name,role:member.area,workId:profile.workId??subject};
}
type Answer={ok:true}|{ok:false,error:string};
const error=(message:string):Answer=>({ok:false,error:message});
export async function updateAccount(db:D1Database,a:Account,payload:unknown):Promise<Answer>{
 const {owner,subject,email,profile,member}=a;
 const isOwner=subject===owner;
 if(z.object({action:z.literal("logout")}).safeParse(payload).success){
  await db.prepare("UPDATE profiles SET remembered=0 WHERE owner=? AND subject=?").bind(owner,subject).run();
  return {ok:true};
 }
 if(z.object({action:z.literal("delete")}).safeParse(payload).success){
  const request=z.object({action:z.literal("delete"),confirm:z.literal(true),phone:z.string().max(36)}).strict().safeParse(payload);
  if(!profile||!activeAccess(a)||!request.success)return error("Confirm deletion from your signed-in account.");
  const number=normalizePhone(request.data.phone);
  if(!number||await verifyValue(number,profile.phoneCheck.split(".")[0])!==profile.phoneCheck)
   return error("That phone number does not match your account.");
  return eraseProfile(db,owner,subject,profile,true);
 }
 const parsed=input.safeParse(payload);
 if(!parsed.success)return error("Enter your name and phone number, then choose Owner or Employee.");
 const {action,name,role}=parsed.data;
 const phone=normalizePhone(parsed.data.phone);
 if(!phone)return error("Enter a 10-digit phone number or include your country code with +.");
 if(isOwner!==(role==="owner"))return error(isOwner?"Choose Owner for this account.":"Only the unit owner can choose Owner. Choose Employee to continue.");
 if(!isOwner&&(!email||profile&&(!member||profile.email!==email)))return error("Ask the owner to check your access in Employee details.");
 if(profile){
  if(action==="signup")return error("This account already has a profile. Choose Log in.");
  const salt=profile.phoneCheck.split(".")[0];
  if(await verifyValue(phone,salt)!==profile.phoneCheck||key(name)!==key(profile.name))
   return error("The name or phone number does not match this account. Check both and try again.");
  const saved=await db.prepare("UPDATE profiles SET remembered=1 WHERE owner=? AND subject=? AND phone_check=?").bind(owner,subject,profile.phoneCheck).run();
  if(!saved.meta.changes)return error("Your account changed. Please reload.");
  return {ok:true};
 }
 if(a.removed){
  if(!isOwner&&!member)return error("This account was deleted. Ask the owner to assign an app before signing up again.");
  if(action!=="signup")return error("This account was deleted. Choose Sign up to start again.");
 }
 if(action==="login"&&!isOwner&&!member)return error("New here? Choose Sign up to register your details.");
 const phoneCheck=await verifyValue(phone,crypto.randomUUID());
 // Guard re-registration in the transaction. A new account cannot edit historical uploads.
 const statements=[db.prepare(`INSERT INTO profiles(owner,subject,email,name,phone_check,remembered,work_id)
  SELECT ?,?,?,?,?,1,?
  WHERE EXISTS(SELECT 1 FROM removed_accounts WHERE owner=? AND subject=?)=?
    AND (?=1 OR EXISTS(SELECT 1 FROM staff WHERE owner=? AND email=?))
  ON CONFLICT DO NOTHING`).bind(owner,subject,email,name,phoneCheck,a.removed&&!isOwner?crypto.randomUUID():null,
    owner,subject,Number(a.removed),Number(isOwner||!a.removed),owner,email)];
 if(!isOwner){
  // A new employee starts with their own work only. Keep any department already assigned.
  statements.push(db.prepare("INSERT INTO staff(owner,email,name,area) SELECT ?,?,?,'employees' WHERE EXISTS(SELECT 1 FROM profiles WHERE owner=? AND subject=? AND phone_check=?) ON CONFLICT(owner,email) DO UPDATE SET name=excluded.name").bind(owner,email,name,owner,subject,phoneCheck));
 }
 if(a.removed)statements.push(db.prepare(`DELETE FROM removed_accounts WHERE owner=? AND subject=?
  AND EXISTS(SELECT 1 FROM profiles WHERE owner=? AND subject=? AND phone_check=?)`).bind(owner,subject,owner,subject,phoneCheck));
 const result=await db.batch(statements);
 if(!result[0].meta.changes)return error("This account is already registered. Log in with your original account.");
 return {ok:true};
}

// Only expose an opaque registration tag to guard actions from stale tabs.
type ListedProfile=Pick<Profile,"name"|"phoneCheck"|"email">&{subject:string,workId?:string|null};
async function registrationTag(p:ListedProfile){
 const value=JSON.stringify([p.subject,p.email,p.name,p.phoneCheck.split(".")[0]]);
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
 return btoa(String.fromCharCode(...new Uint8Array(digest)));
}
export async function teamDirectory(db:D1Database,user:Access):Promise<TeamEntry[]>{
 if(user.role!=="owner"||user.subject!==user.owner)throw Error("Only the owner can manage accounts.");
 const [assigned,registered,details,totals]=await db.batch([
  db.prepare("SELECT name,email,area FROM staff WHERE owner=? AND email<>?").bind(user.owner,user.email),
  db.prepare("SELECT name,email,subject,phone_check AS phoneCheck,work_id AS workId FROM profiles WHERE owner=? AND subject<>owner").bind(user.owner),
  db.prepare("SELECT email,phone,job,joined FROM employee_details WHERE owner=?").bind(user.owner),
  db.prepare(`SELECT json_extract(data,'$.workerId') AS who,MAX(json_extract(data,'$.date')) AS lastWork,
   SUM(json_extract(data,'$.pieces')) AS totalPieces,
   SUM(CASE WHEN json_extract(data,'$.date')=? THEN json_extract(data,'$.pieces') ELSE 0 END) AS todayPieces
   FROM entries WHERE owner=? AND json_extract(data,'$.kind')='Work' GROUP BY who`).bind(nowDay(),user.owner)
 ]);
 const contacts=new Map((details.results as (Contact&{email:string})[]).map(d=>[d.email,{job:d.job,phone:d.phone,joined:d.joined}]));
 const stats=new Map((totals.results as {who:string,todayPieces:number,totalPieces:number,lastWork:string}[]).map(t=>[t.who,{todayPieces:t.todayPieces,totalPieces:t.totalPieces,lastWork:t.lastWork}]));
 const zero={totalPieces:0,todayPieces:0,lastWork:null};
 const all=new Map<string,TeamEntry>();
 for(const member of assigned.results as Member[]){
  all.set(member.email,{...member,...(contacts.get(member.email)??blankContact),...zero,registration:null});
 }
 await Promise.all((registered.results as ListedProfile[]).map(async p=>{
  const registration=await registrationTag(p);
  all.set(p.email,{name:p.name,email:p.email,code:staffCode(p.workId??p.subject),area:all.get(p.email)?.area??null,registration,
   ...(contacts.get(p.email)??blankContact),...(stats.get(p.workId??p.subject)??zero)});
 }));
 return [...all.values()].sort((a,b)=>Number(!!b.registration)-Number(!!a.registration)||a.name.localeCompare(b.name)||a.email.localeCompare(b.email));
}
const changed="This account changed. Reopen Employee details to refresh the list.";
async function lookup(db:D1Database,owner:string,email:string){
 const [found]=await db.batch([db.prepare("SELECT name,email,subject,phone_check AS phoneCheck FROM profiles WHERE owner=? AND email=?").bind(owner,email)]);
 return found.results[0] as ListedProfile|undefined;
}
export async function deleteMember(db:D1Database,user:Access,request:{email:string,registration:string,confirm:boolean}):Promise<Answer>{
 if(user.role!=="owner"||user.subject!==user.owner||request.email===user.email||request.confirm!==true)
  return error("Only the owner can confirm deletion of an employee account.");
 const target=await lookup(db,user.owner,request.email);
 if(!target||target.subject===user.owner||request.registration!==await registrationTag(target))return error(changed);
 return eraseProfile(db,user.owner,target.subject,target,false);
}
// Atomic removal of access and profile. Work and wage records remain in the book.
async function eraseProfile(db:D1Database,owner:string,subject:string,p:Pick<Profile,"name"|"email"|"phoneCheck">,self:boolean):Promise<Answer>{
 const match="owner=? AND subject=? AND email=? AND name=? AND phone_check=?"+
  (self?" AND remembered=1":" AND subject<>owner AND EXISTS (SELECT 1 FROM profiles AS manager WHERE manager.owner=? AND manager.subject=manager.owner AND manager.remembered=1)");
 const args=[owner,subject,p.email,p.name,p.phoneCheck,...(self?[]:[owner])];
 const result=await db.batch([
  db.prepare("INSERT INTO removed_accounts(owner,subject) SELECT owner,subject FROM profiles WHERE "+match).bind(...args),
  db.prepare("DELETE FROM staff WHERE owner=? AND email=? AND EXISTS (SELECT 1 FROM profiles WHERE "+match+")").bind(owner,p.email,...args),
  db.prepare("DELETE FROM employee_details WHERE owner=? AND email=? AND EXISTS (SELECT 1 FROM profiles WHERE "+match+")").bind(owner,p.email,...args),
  db.prepare("DELETE FROM profiles WHERE "+match).bind(...args)
 ]);
 return result[3].meta.changes===1?{ok:true}:error(self?"Your account changed. Reload and try again.":changed);
}
export async function saveMember(db:D1Database,user:Access,member:Member,contact:Contact,registration:string|null):Promise<Answer>{
 const {email,name,area}=member,{owner}=user;
 if(user.role!=="owner"||user.subject!==owner||user.email===email)return error("Only employee details can be assigned here.");
 const p=await lookup(db,owner,email);
 if(p?.subject===owner||(p?await registrationTag(p):null)!==registration)return error(changed);
 const guard=p?"EXISTS (SELECT 1 FROM profiles WHERE owner=? AND email=? AND subject=? AND phone_check=? AND name=?)":
  "NOT EXISTS (SELECT 1 FROM profiles WHERE owner=? AND email=?)";
 const args=p?[owner,email,p.subject,p.phoneCheck,p.name]:[owner,email];
 const writes=[
  db.prepare("INSERT INTO staff(owner,email,name,area) SELECT ?,?,?,? WHERE "+guard+" ON CONFLICT(owner,email) DO UPDATE SET name=excluded.name,area=excluded.area").bind(owner,email,name,area,...args),
  db.prepare("INSERT INTO employee_details(owner,email,phone,job,joined) SELECT ?,?,?,?,? WHERE "+guard+" ON CONFLICT(owner,email) DO UPDATE SET phone=excluded.phone,job=excluded.job,joined=excluded.joined").bind(owner,email,contact.phone,contact.job,contact.joined,...args)
 ];
 if(p)writes.push(db.prepare("UPDATE profiles SET name=? WHERE owner=? AND email=? AND subject=? AND phone_check=? AND name=?").bind(name,...args));
 const result=await db.batch(writes);
 return result[0].meta.changes?{ok:true}:error(changed);
}
