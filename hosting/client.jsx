import {createRoot} from "react-dom/client";
import {ArrowRight,Building2,Link2,ShieldCheck,Smartphone} from "lucide-react";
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

function OwnerAccess(){
 return <Card>
  <h1>Owner dashboard</h1>
  <p className="hint">Use the shop owner’s Netlify account to open this dashboard.</p>
  <a className="primary net-action" href="/api/team-sign-in?area=owner"><Building2 size={19}/>Continue with Netlify</a>
  <a className="staff-switch" href="/employees/">Employee work <ArrowRight size={17}/></a>
 </Card>;
}

function EmployeeLink({error,retry}){
 return <Card section={area||"employees"}>
  <h1>{error?"Couldn’t open this link":"Open your work page"}</h1>
  {error?<p className="hint" role="alert">{error}</p>:<>
   <p className="hint">Ask the owner to send your private link. Open it on the phone you use for work.</p>
   <div className="link-steps">
    <p><Link2 size={21}/>Tap your link within 24 hours.</p>
    <p><Smartphone size={21}/>Next time, open Stitchbook in this same browser.</p>
   </div>
  </>}
  {retry&&<button className="primary net-action" onClick={retry}>Try again</button>}
  {error&&<a className="staff-switch" href="/employees/">Open My work on this phone <ArrowRight size={17}/></a>}
  {area!=="employees"&&<a className="staff-switch" href="/owner/"><Building2 size={17}/>Owner dashboard</a>}
 </Card>;
}

async function open(linked=false){
 const resp=await fetch("/api/screen?area="+(area||""),{cache:"no-store"});
 const data=await resp.json().catch(()=>({}));
 if(resp.status===401||resp.redirected||resp.status===403&&data.signIn){
  if(linked)return <EmployeeLink error="This browser couldn’t remember your phone. Allow cookies and ask for a new link."/>;
  return area==="owner"?<OwnerAccess/>:<EmployeeLink/>;
 }
 if(resp.status===403)return area==="owner"?<OwnerAccess/>:<EmployeeLink error={data.error||"Ask the owner to check your access."}/>;
 if(!resp.ok)return <Message title="Workspace unavailable" body={data.error}/>;
 if(data.mode==="restricted")return <Message title="Employees only" body="Open your private link on your own phone to record daily work." href="/owner/" action="Open owner dashboard"/>;
 if(data.mode==="unassigned"||data.mode==="profile"&&!data.owner)return <EmployeeLink/>;
 if(data.mode==="profile")return <MemberGate {...data} area={area} signOut="/"/>;
 if(data.mode==="assigned"){location.replace("/"+data.role+"/");return}
 if(data.mode!=="app")throw Error("Unknown screen");
 if(!area)return <Launcher actor={data.actor} book={data.book} day={data.day}/>;
 return <Workspace area={area} isOwner={data.role==="owner"} actor={data.actor} role={data.role} initial={data.book} day={data.day}/>;
}

// A normal page request or a preview fetch cannot use the invitation.
// Keep the secret out of request URLs, browser history and persistent storage.
async function connect(token){
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return <EmployeeLink error="This link is incomplete. Ask the owner for a new private link."/>;
 while(document.hidden)await new Promise(resolve=>document.addEventListener("visibilitychange",resolve,{once:true}));
 const retry=()=>render(connect(token));
 const offline="Check your internet connection and try again.";
 let resp;
 try{
  resp=await fetch("/auth/employee",{method:"POST",headers:{"content-type":"application/json"},
   body:JSON.stringify({token}),cache:"no-store",redirect:"error"});
 }catch{return <EmployeeLink error={offline} retry={retry}/>}
 if(resp.status===429)return <EmployeeLink error="Wait a minute and try again." retry={retry}/>;
 const data=await resp.json().catch(()=>null);
 if(!resp.ok||!data?.ok||!workAreas.includes(data.area)){
  const temporary=resp.status>=500||resp.status===409&&data?.retry;
  return <EmployeeLink error={data?.error||offline} retry={temporary?retry:null}/>;
 }
 try{
  const bc=new BroadcastChannel("stitchbook-account");
  bc.postMessage("update");bc.close();
 }catch{}
 return open(true);
}
function render(pending){
 pending.then(page=>{if(page)root.render(page)}).catch(()=>root.render(<Message title="Could not connect" body="Check your internet connection and try again."/>));
}
function start(){
 if(area==="employees"&&location.hash.startsWith("#join=")){
  const token=location.hash.slice(6);
  history.replaceState(null,"",location.pathname);
  render(connect(token));
 }else render(open());
}
window.addEventListener("hashchange",()=>{
 if(area==="employees"&&location.hash.startsWith("#join="))location.reload();
});
start();
