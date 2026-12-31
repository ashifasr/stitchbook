import {useState} from "react";
import {createRoot} from "react-dom/client";
import {ArrowRight,Building2,KeyRound,LoaderCircle,Phone,ShieldCheck,UserRound} from "lucide-react";
import {areas,titles,workAreas} from "../app/model";
import {MemberGate} from "../app/account";
import {Launcher} from "../app/launcher";
import Workspace from "../app/workspace";

const root=createRoot(document.querySelector("#app"));
const area=areas.find(a=>location.pathname.replace(/\/$/,"")==="/"+a);

function Card({children,section=area}){
 return <div className="access-page">
  <header className="mast"><div className="hub-header wrap">
   <div className="brand"><img src="/favicon.svg" alt="" width="40" height="40"/>Stitchbook</div>
   <span className="secure-note"><ShieldCheck size={17}/>Private workspace</span>
  </div></header>
  <main className="access-main"><section className="panel access-panel net-card">
   <div className="access-context"><img src={section?"/"+section+".svg":"/favicon.svg"} width="30" height="30" alt=""/>{section?titles[section]:"Production apps"}</div>
   {children}
  </section></main>
 </div>;
}

function Message({title,body,href=location.pathname,action="Try again"}){
 return <Card><h1>{title}</h1><p className="hint">{body}</p><a className="primary net-action" href={href}>{action}</a>
</Card>;
}

function TeamLogin(){
 return <Card>
  <h1>Owner sign-in</h1>
  <p className="hint">Sign in with the Netlify account that owns this shop. Then open your Stitchbook profile.</p>
  <a className="primary net-action" href="/api/team-sign-in?area=owner"><Building2 size={19}/>Sign in with Netlify</a>
  <a className="staff-switch" href="/employees/">Employee sign-up or login <ArrowRight size={17}/></a>
 </Card>;
}

function StaffLogin(){
 const [signup,setSignup]=useState(true),[busy,setBusy]=useState(false),[error,fail]=useState("");
 const [name,setName]=useState(""),[phone,setPhone]=useState(""),[code,setCode]=useState("");
 async function submit(event){
  event.preventDefault();
  if(busy)return;
  const digits=code.replace(/[ -]/g,"");
  if(!/^\d{12}$/.test(digits))return fail("Enter all 12 digits of the code from your owner.");
  if(!name.trim()||!phone.trim())return fail("Enter your name and phone number.");
  setBusy(true);fail("");
  try{
   const resp=await fetch("/auth/employee",{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({name,phone,code:digits}),cache:"no-store"});
   if(resp.status===429)return fail("Too many tries. Wait a minute and try again.");
   const data=await resp.json().catch(()=>null);
   if(!resp.ok||!data?.ok||!workAreas.includes(data.area))return fail(data?.error||"Could not sign in. Try again.");
   try{
    const bc=new BroadcastChannel("stitchbook-account");
    bc.postMessage("update");bc.close();
   }catch{}
   location.replace("/"+(area==="employees"?"employees":data.area)+"/");
  }catch{fail("Check your connection and try again.")}
  finally{setBusy(false)}
 }
 return <Card section={area||"employees"}>
  <h1>{signup?"Employee sign-up":"Employee login"}</h1>
  <p className="hint">{signup?"Use the name and phone number your owner added. Ask them for your one-time code.":"Ask your owner for a new code if you signed out or changed phones."}</p>
  <div className="switch account-tabs" aria-label="Employee account">
   {[true,false].map(first=><button key={String(first)} type="button" disabled={busy} aria-pressed={signup===first}
     onClick={()=>{setSignup(first);fail("")}}>{first?"Sign up":"Log in"}</button>)}
  </div>
  <form method="post" action="/auth/employee" className="fields access-fields" onSubmit={submit} onChange={()=>fail("")}>
   <label>Full name<span className="access-input"><UserRound size={19}/><input autoComplete="name" required maxLength={80} placeholder="Enter your name" value={name} onChange={e=>setName(e.target.value)} disabled={busy}/></span></label>
   <label>Phone number<span className="access-input"><Phone size={19}/><input type="tel" inputMode="tel" autoComplete="tel" required maxLength={36} placeholder="Enter your phone number" value={phone} onChange={e=>setPhone(e.target.value)} disabled={busy}/></span></label>
   <label>One-time code<span className="access-input"><KeyRound size={19}/><input type="text" inputMode="numeric" autoComplete="one-time-code" required maxLength={24} placeholder="12 digits from your owner" value={code} onChange={e=>setCode(e.target.value)} disabled={busy}/></span></label>
   {error&&<p className="error" role="alert">{error}</p>}
   <button type="submit" className="primary" disabled={busy}>{busy?<LoaderCircle className="spin" size={19}/>:null}{busy?"Please wait…":signup?"Sign up":"Log in"}{!busy&&<ArrowRight size={19}/>}</button>
   <p className="remember-line"><ShieldCheck size={17}/>Stay signed in on this phone</p>
  </form>
  {area!=="employees"&&<a className="staff-switch" href="/api/team-sign-in?area=owner"><Building2 size={17}/>Owner sign-in</a>}
 </Card>;
}

async function open(){
 const resp=await fetch("/api/screen?area="+(area||""),{cache:"no-store"});
 const data=await resp.json().catch(()=>({}));
 if(resp.status===401||resp.redirected||resp.status===403&&data.signIn)
  return area==="owner"?<TeamLogin/>:<StaffLogin/>;
 if(resp.status===403)return <Message title="Account unavailable" body={data.error||"Ask the owner to check your access."} href="/api/team-sign-in" action="Check team account"/>;
 if(!resp.ok)return <Message title="Workspace unavailable" body={data.error}/>;
 if(data.mode==="restricted")return <Message title="Employees only" body="Use an employee account to record daily work." href="/owner" action="Open owner dashboard"/>;
 if(data.mode==="unassigned")return <Message title={data.removed?"Account deleted":"Ask your owner for access"} body="Ask the owner to assign your team email in Employee details. Then check again." action="Check access"/>;
 if(data.mode==="profile")return <MemberGate {...data} area={area} signOut="/"/>;
 if(data.mode==="assigned"){location.replace("/"+data.role);return}
 if(data.mode!=="app")throw Error("Unknown screen");
 if(!area)return <Launcher actor={data.actor} book={data.book} day={data.day}/>;
 return <Workspace area={area} isOwner={data.role==="owner"} actor={data.actor} role={data.role} initial={data.book} day={data.day}/>;
}
open().then(page=>{if(page)root.render(page)}).catch(()=>root.render(<Message title="Could not connect" body="Check your internet connection and try again."/>));
