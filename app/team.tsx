"use client";
import {useState,useEffect} from "react";
import {Check,Copy,Download,KeyRound,LoaderCircle,Pencil,Search,Trash2,UserRoundMinus,UserRoundPlus,UsersRound} from "lucide-react";
import {ContactFields,ContactLine} from "./people";
import {Modal,Picker,download} from "./forms";
import {type Member,type TeamEntry,type Contact,contactSchema,blankContact,csvTable,num,date,workAreas,titles} from "./model";

const netlify=process.env.NEXT_PUBLIC_STITCHBOOK_HOST==="netlify";
const address=(value:string)=>value.endsWith("@staff.invalid")?"":value;
type Invite={code:string,name:string,area:Member["area"],expires:number};
type View="list"|"edit"|"remove"|"delete"|"invite";
type RequestBody={type:"add",member:Member,registration:string|null,contact:Contact,issueCode?:boolean}|{type:"code",email:string,registration:string|null}|{type:"remove",email:string}|{type:"delete",email:string,registration:string,confirm:true};
const headings={invite:"One-time code",list:"Employee details",edit:"Assign app",remove:"Remove access?",delete:"Delete account?"};
function Person({member:m}:{member:TeamEntry}){
 return <div className="member">
  <span aria-hidden>{Array.from(m.name)[0]?.toLocaleUpperCase()}</span>
  <div><b>{m.name}</b>{m.code&&<small>Employee #{m.code}</small>}{address(m.email)&&<small>{m.email}</small>}
   <ContactLine item={m}/><div className="member-status">{m.area?<span>{titles[m.area]}</span>:<span className="paused">Access removed</span>}
    {!m.registration&&<small>Awaiting signup</small>}
   </div>
  </div>
 </div>;
}
export function Team({close}:{close:()=>void}){
 const [invite,setInvite]=useState<Invite|null>(null),[copied,setCopied]=useState(false);
 async function copyCode(){
  if(!invite)return;
  try{await navigator.clipboard.writeText(invite.code);setCopied(true);fail("")}
  catch{fail("Select the code and copy it, or read it to the employee.")}
 }
 const [members,setMembers]=useState<TeamEntry[]>([]),[busy,setBusy]=useState(true),[error,fail]=useState(""),[feedback,show]=useState("");
 const [contact,setContact]=useState<Contact>(blankContact);
 const [view,change]=useState<View>("list"),[selected,select]=useState<TeamEntry|null>(null),[query,search]=useState("");
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[area,setArea]=useState<Member["area"]>("employees");
 function go(next:View,m:TeamEntry|null=null){
  setInvite(null);setCopied(false);change(next);select(m);fail("");show("");
  setContact(m?{phone:m.phone,job:m.job,joined:m.joined}:blankContact);
  setName(m?.name||"");setEmail(m?.email||"");setArea(m?.area||"employees");
 }
 async function sync(body?:RequestBody){
  setBusy(true);fail("");show("");
  try{
   const resp=await fetch(body?.type==="code"?"/api/staff-code":"/api/team",body?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
   if(resp.status===403){window.location.reload();return}
   const result=await resp.json() as {members?:TeamEntry[],ok?:boolean,error?:string,invite?:Invite};
   if(!resp.ok)throw Error(result.error||"Could not save. Please try again.");
   if(body?.type==="delete"&&result.ok)setMembers(list=>list.filter(m=>m.registration!==body.registration));
   else if(result.members)setMembers(result.members);
   else throw Error("Reopen Employee details to check your changes.");
   if(result.invite){
    go("invite");setInvite(result.invite);search("");return;
   }
   if(body){
    go("list");search("");
    show(body.type==="remove"?"Access removed.":body.type==="delete"?"Account deleted. Past records kept.":"Employee details saved.");
   }
  }catch(e){fail(e instanceof Error?e.message:"Check your connection.")}
  finally{setBusy(false)}
 }
 useEffect(()=>{void sync()},[]);
 useEffect(()=>{
  if(busy||view!=="list")return;
  const controller=new AbortController();
  const check=async()=>{
   if(document.hidden)return;
   try{
    const resp=await fetch("/api/team",{cache:"no-store",signal:controller.signal});
    if(resp.status===403){window.location.reload();return}
    if(resp.ok){const list=await resp.json() as {members?:TeamEntry[]};if(!controller.signal.aborted&&Array.isArray(list.members))setMembers(list.members)}
   }catch{}
  };
  const interval=setInterval(check,10000);
  return ()=>{controller.abort();clearInterval(interval)};
 },[busy,view]);
 const duplicate=!selected&&members.some(m=>m.email===email.trim().toLowerCase());
 const filtered=members.filter(m=>[m.name,address(m.email),m.phone,m.job,m.code?"#"+m.code:"",m.area?titles[m.area]:""].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 function exportList(){
  download(csvTable([["Name","Employee code","Email","Contact number","Job","Joined","App","Status","Pieces today","Total pieces","Last work"],
   ...filtered.map(m=>[m.name,m.code?"#"+m.code:"",address(m.email),m.phone,m.job,m.joined,m.area?titles[m.area]:"",m.area?m.registration?"Registered":"Awaiting signup":"Access removed",m.todayPieces,m.totalPieces,m.lastWork||""])]),
   "text/csv;charset=utf-8","Stitchbook-employees.csv");
 }
 const removing=view==="remove";
 function confirm(){
  if(busy||!selected)return;
  if(removing)void sync({type:"remove",email:selected.email});
  else if(view==="delete"&&selected.registration)
   void sync({type:"delete",email:selected.email,registration:selected.registration,confirm:true});
 }
 return <Modal key={view} title={view==="edit"&&selected?.area?"Edit employee":headings[view]} busy={busy&&view!=="list"} error={error} close={close}>
  {view==="invite"&&invite?<div className="fields staff staff-invite">
   <div><h3>{invite.name}</h3><p className="hint">{titles[invite.area]}</p></div>
   <div><p className="invite-label">Share only with this employee</p>
    <output aria-label="One-time code" className="invite-number">{invite.code.match(/.{4}/g)?.join(" ")}</output></div>
   <button className="primary" type="button" onClick={copyCode}>{copied?<Check size={19}/>:<Copy size={19}/>}{copied?"Code copied":"Copy code"}</button>
   <p className="hint">Ask them to open Stitchbook and enter their name, phone and code. It works once and expires in 24 hours.</p>
   <p className="hint">This code is shown only here. You can make a new one in Employee details.</p>
   <button className="secondary" type="button" onClick={()=>go("list")}>Done</button>
  </div>:view==="list"?<div className="fields staff">
   <div className="team-toolbar">
    <h3>Employees ({members.length})</h3>
    <button className="primary" disabled={busy} onClick={()=>go("edit")}><UserRoundPlus size={18}/>Assign app</button>
   </div>
   {feedback&&<div role="status" className="team-result"><Check size={19}/>{feedback}</div>}
   {members.length>0&&<label className="member-search"><Search size={18}/><input type="search" aria-label="Search team" value={query} onChange={e=>search(e.target.value)} placeholder="Search name, email, phone or job"/></label>}
   {!!filtered.length&&<button className="export-csv people-export" onClick={exportList}><Download size={17}/>Export CSV</button>}
   {busy?<p role="status" className="hint"><LoaderCircle className="spin" size={17}/> Loading members…</p>:
    error?<button className="secondary" onClick={()=>sync()}>Retry</button>:
    !members.length?<div className="team-empty"><UsersRound size={31}/><b>No team members yet</b><p className="hint">{netlify?"Choose Assign app, enter a name and phone number, then give the employee their one-time code.":"Employees appear here when they sign up. You can also assign an app using their sign-in email."}</p></div>:
    !filtered.length?<div className="team-empty"><b>No matching members</b><button className="secondary" onClick={()=>search("")}>Clear search</button></div>:
    <ul className="team-list">{filtered.map(m=><li key={m.email}>
     <Person member={m}/>
     {m.registration&&<><div className="member-tally"><span>Today <b>{num(m.todayPieces)} pcs</b></span><span>All time <b>{num(m.totalPieces)} pcs</b></span></div>
      {m.lastWork&&<small className="last-work">Last work on {date(m.lastWork)}</small>}</>}
     <div className="member-actions">
      <button className="secondary" aria-label={(m.area?"Edit details for ":"Assign app to ")+m.name} onClick={()=>go("edit",m)}><Pencil size={16}/>{m.area?"Edit details":"Assign app"}</button>
      {m.registration?<button className="delete-link" aria-label={"Delete account for "+m.name} onClick={()=>go("delete",m)}><Trash2 size={17}/>Delete account</button>:
       <button className="delete-link" aria-label={"Remove access for "+m.name} onClick={()=>go("remove",m)}><UserRoundMinus size={17}/>Remove access</button>}
     </div>
     {netlify&&m.area&&(m.phone?<button type="button" className="secondary invite-button" disabled={busy}
      aria-label={"New code for "+m.name} onClick={()=>sync({type:"code",email:m.email,registration:m.registration})}>
      <KeyRound size={17}/>New one-time code</button>:<p className="hint invite-setup">Add a phone number in Edit details to create a sign-in code.</p>)}
    </li>)}</ul>}
  </div>:view==="edit"?<form className="fields staff" onSubmit={e=>{e.preventDefault();if(!contactSchema.safeParse(contact).success)return fail("Check the phone number and joining date.");if(!duplicate&&!busy)void sync({type:"add",member:{name,email,area},registration:selected?.registration||null,contact,issueCode:netlify&&!selected?.registration})}}>
   <p className="hint">Choose Employees for daily work only. A department also includes access to the employee’s own work.</p>
   <label>Name<input required disabled={busy} maxLength={80} value={name} autoComplete="off" onChange={e=>setName(e.target.value)} placeholder="Team member name"/></label>
   {(!netlify||selected&&address(email))&&<label>Sign-in email<input required disabled={busy} type="email" maxLength={254} value={email} autoComplete="off" readOnly={!!selected} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label>}
   <ContactFields contact={contact} set={setContact} busy={busy} forSignup={netlify}/>
   <label>App<Picker disabled={busy} options={workAreas.map(a=>titles[a])} label="Assigned app" value={titles[area]} onChange={s=>setArea(workAreas.find(a=>titles[a]===s)!)}/></label>
   {netlify&&<p className="hint">{!selected?.registration?"Save to get a one-time code. Share it privately with this employee.":"Editing a phone number or app signs the employee out. Use New one-time code to sign them in again."}</p>}
   {duplicate&&<p className="hint">This email is already listed. Edit the member’s access instead.</p>}
   <div className="buttons plain">
    <button type="button" className="secondary" disabled={busy} onClick={()=>go("list")}>Cancel</button>
    <button className="primary" disabled={busy||duplicate}>{busy?"Saving…":netlify&&!selected?.registration?"Save & get code":selected?.area?"Save changes":"Assign app"}</button>
   </div>
   {selected?.area&&<button className="delete-link" type="button" disabled={busy} onClick={()=>go("remove",selected)}><UserRoundMinus size={17}/>Remove access</button>}
  </form>:selected&&<div className="fields team-confirm">
    <Person member={selected}/>
    {removing?<p>{selected.registration?"This signs the employee out and stops access. Their account and past work stay saved. You can assign an app again later.":"This cancels the app assignment. This person has not signed up yet."}</p>:<>
     <p>This permanently deletes the employee’s Stitchbook account and contact details and signs them out of all apps. This can’t be undone.</p>
     <p className="hint">Past work and wages stay on file. You must assign an app to this employee before they can sign up again.</p>
    </>}
    <div className="buttons plain">
     <button className="secondary" disabled={busy} onClick={()=>go("list")}>Cancel</button>
     <button className="primary danger" disabled={busy} onClick={confirm}>
      {busy?<LoaderCircle size={18} className="spin"/>:removing?<UserRoundMinus size={18}/>:<Trash2 size={18}/>}
      {busy?"Please wait…":removing?"Remove access":"Delete account"}
     </button>
    </div>
   </div>}
 </Modal>
}
