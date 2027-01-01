"use client";
import {useEffect,useState,type FormEvent} from "react";
import {Building2,Check,CheckCircle2,LoaderCircle,LockKeyhole,LogOut,Phone,ShieldCheck,Trash2,UserRound} from "lucide-react";
import {Modal} from "./forms";
import {titles,type Area} from "./model";

const netlify=process.env.NEXT_PUBLIC_STITCHBOOK_HOST==="netlify";

async function submitAccount(data:Record<string,string|boolean>){
 const response=await fetch("/api/account",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
 const result=await response.json() as {ok?:boolean,error?:string};
 if(!response.ok||!result.ok)throw Error(result.error||"Please try again.");
 try{
  const bc=new BroadcastChannel("stitchbook-account");
  bc.postMessage("update");bc.close();
 }catch{}
 window.location.reload();
}
function useAccountSync(){
 useEffect(()=>{
  const refresh=()=>window.location.reload();
  const pageshow=(e:PageTransitionEvent)=>{if(e.persisted)refresh()};
  window.addEventListener("pageshow",pageshow);
  const channel=typeof BroadcastChannel==="undefined"?null:new BroadcastChannel("stitchbook-account");
  if(channel)channel.onmessage=refresh;
  return ()=>{channel?.close();window.removeEventListener("pageshow",pageshow)};
 },[]);
}

export function MemberGate({area,existing,owner,invited,signOut,removed}:{area?:Area,existing:boolean,owner:boolean,invited:boolean,signOut:string,removed:boolean}){
 useAccountSync();
 const employeesOnly=area==="employees";
 const [mode,setMode]=useState<"login"|"signup">(!removed&&(existing||invited||owner)?"login":"signup");
 const [role,setRole]=useState<"employee"|"owner">(owner?"owner":"employee");
 const [name,setName]=useState(""),[phone,setPhone]=useState("");
 const [error,fail]=useState(""),[busy,setBusy]=useState(false);
 const login=mode==="login";
 async function submit(e:FormEvent){
  e.preventDefault();
  if(busy)return;
  setBusy(true);fail("");
  try{await submitAccount({action:mode,name,phone,role:employeesOnly?"employee":role})}
  catch(reason){fail(reason instanceof Error?reason.message:"Check your connection.");setBusy(false)}
 }
 return <div className="access-page">
  <header className="mast"><div className="hub-header wrap">
    <div className="brand"><img src="/favicon.svg" alt="" width={40} height={40}/>Stitchbook</div>
    <span className="secure-note"><LockKeyhole size={16}/>Private workspace</span>
  </div></header>
  <main className="access-main">
   <section className="panel access-panel">
    <div className="access-context"><img src={area?"/"+area+".svg":"/favicon.svg"} width="30" height="30" alt=""/>{area?area==="owner"?"Owner dashboard":titles[area]:"Production apps"}</div>
    {removed&&!invited&&!owner?<div className="removed-message" role="status">
     <h1>Account deleted</h1>
     <p>Your Stitchbook profile has been deleted. The unit keeps past work and wage records.</p>
     <p className="hint">Ask the owner to assign you an app before you sign up again.</p>
     <button className="secondary" onClick={()=>window.location.reload()}>Check access</button>
    </div>:<>
    <h1>{netlify?"Confirm your details":login?"Welcome back":"Create your account"}</h1>
    <p className="hint">{netlify?(existing?"Enter the name and phone number on your owner profile.":"Enter your name and phone number to set up the owner profile."):removed?"Your old Stitchbook account was deleted. Sign up to create a new one.":login?(!existing&&(owner||invited)?"Your first login saves your name and phone number.":"Enter the details you used to sign up."):"Use one account across your Stitchbook apps."}</p>
    {!netlify&&!removed&&<div className="switch account-tabs" aria-label="Account options">
     <button type="button" aria-pressed={login} disabled={busy} onClick={()=>{setMode("login");fail("")}}>Log in</button>
     <button type="button" aria-pressed={!login} disabled={busy} onClick={()=>{setMode("signup");fail("")}}>Sign up</button>
    </div>}
    <form method="post" action="/api/account" onSubmit={submit} className="fields access-fields" onChange={()=>fail("")}>
     <label>Full name<span className="access-input"><UserRound size={19}/><input autoComplete="name" required maxLength={80} name="name" placeholder="Enter your name" value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></span></label>
     <label>Phone number<span className="access-input"><Phone size={18}/><input type="tel" inputMode="tel" autoComplete="tel" name="phone" required maxLength={36} placeholder="10 digits or +country code" value={phone} onChange={e=>setPhone(e.target.value)} disabled={busy}/></span></label>
     {!netlify&&!employeesOnly&&<fieldset disabled={busy} className="account-roles">
      <legend>I am an</legend>
      <div>{(["owner","employee"] as const).map(v=><button type="button" key={v} aria-pressed={role===v} onClick={()=>{setRole(v);fail("")}}>
       {v==="owner"?<Building2 size={20}/>:<UserRound size={20}/>}{v==="owner"?"Owner":"Employee"}{role===v&&<CheckCircle2 size={17}/>}
      </button>)}</div>
     </fieldset>}
     {error&&<p className="error" role="alert">{error}</p>}
     <button type="submit" disabled={busy} className="primary">{busy?<LoaderCircle size={20} className="spin"/>:null}{busy?"Please wait…":netlify?"Open dashboard":login?"Log in":"Sign up"}</button>
     <p className="remember-line"><Check size={17}/>Remember me across my apps</p>
    </form>
    </>}
   </section>
   {netlify?<p className="remember-line">Owner access is protected by Netlify.</p>:<a className="switch-person" href={signOut} target="_top">Use a different ChatGPT account</a>}
  </main>
 </div>;
}

export function AccountButton({name,owner,showName=false}:{name:string,owner:boolean,showName?:boolean}){
 useAccountSync();
 const [view,setView]=useState<"account"|"delete"|null>(null),[busy,setBusy]=useState(false),[error,fail]=useState("");
 const [phone,setPhone]=useState("");
 function change(next:typeof view){
  if(busy)return;
  setPhone("");fail("");setView(next);
 }
 async function apply(action:"logout"|"delete"){
  if(busy)return;
  setBusy(true);fail("");
  try{await submitAccount(action==="delete"?{action,confirm:true,phone}:{action})}
  catch(reason){fail(reason instanceof Error?reason.message:"Please try again.");setBusy(false)}
 }
 return <>
  <button className={"profile-btn"+(showName?" with-name":"")} aria-label={"Account for "+name} title={name+" · Account"} onClick={()=>change("account")}>
   <span>{Array.from(name)[0]?.toLocaleUpperCase()}</span>{showName&&<b>{name}</b>}
  </button>
  {view&&<Modal title={view==="account"?"My account":"Delete my account?"} error={error} busy={busy} close={()=>change(null)}>
   <div className="fields profile-fields">
    <div className="profile-row"><span>{owner?<ShieldCheck/>:<UserRound/>}</span><div><b>{name}</b><small>{owner?"Owner":"Employee"}</small></div></div>
    {view==="account"?<>
     <p className="hint">{netlify&&!owner?"This browser remembers you. If you disconnect, ask the owner for a new private link.":"You stay logged in until you log out. Logging out closes your apps on all devices."}</p>
     <button className="secondary" onClick={()=>apply("logout")} disabled={busy}><LogOut size={18}/>{netlify&&!owner?(busy?"Disconnecting…":"Disconnect this phone"):busy?"Logging out…":"Log out of Stitchbook"}</button>
     <button className="delete-link" disabled={busy} onClick={()=>change("delete")}><Trash2 size={17}/>Delete my account</button>
    </>:<>
     <p>This permanently deletes your Stitchbook profile and signs you out on all devices. {netlify?(owner?"Your Netlify team account stays active.":"You’ll need a new invitation to return."):"Your ChatGPT account stays active."}</p>
     <p className="hint">{owner?"You still own this unit. All records and staff accounts stay in place. Use the same account to return as owner.":"The unit keeps your name on past work and wage records. The owner must assign you an app before you can return."}</p>
     <label>Enter your phone number to confirm<input type="tel" inputMode="tel" autoComplete="off" value={phone} maxLength={36} disabled={busy} onChange={e=>{setPhone(e.target.value);fail("")}} placeholder="Your registered phone number"/></label>
     <div className="buttons plain">
      <button className="secondary" onClick={()=>change("account")} disabled={busy}>Cancel</button>
      <button className="primary danger" onClick={()=>apply("delete")} disabled={busy||!phone.trim()}><Trash2 size={18}/>{busy?"Deleting…":"Delete account"}</button>
     </div>
    </>}
   </div>
  </Modal>}
 </>
}
