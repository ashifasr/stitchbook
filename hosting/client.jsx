import {createRoot} from "react-dom/client";
import {ShieldCheck} from "lucide-react";
import {areas,titles} from "../app/model";
import {MemberGate} from "../app/account";
import {Launcher} from "../app/launcher";
import Workspace from "../app/workspace";

const root=createRoot(document.querySelector("#app"));
const area=areas.find(a=>location.pathname.replace(/\/$/,"")==="/"+a);

function Card({children}){
 return <div className="access-page">
  <header className="mast"><div className="hub-header wrap">
   <div className="brand"><img src="/favicon.svg" alt="" width="40" height="40"/>Stitchbook</div>
   <span className="secure-note"><ShieldCheck size={17}/>Private workspace</span>
  </div></header>
  <main className="access-main"><section className="panel access-panel net-card">
   <div className="access-context"><img src={area?"/"+area+".svg":"/favicon.svg"} width="30" height="30" alt=""/>{area?titles[area]:"Production apps"}</div>
   {children}
  </section></main>
 </div>;
}

function Message({title,body,href=location.pathname,action="Try again"}){
 return <Card><h1>{title}</h1><p className="hint">{body}</p><a className="primary net-action" href={href}>{action}</a>
</Card>;
}

async function open(){
 const resp=await fetch("/api/screen?area="+(area||""),{cache:"no-store"});
 if(resp.status===401||resp.status===403||resp.redirected)return <Message title="Team sign-in required" body="Sign in with your Netlify team account, then reopen Stitchbook." action="Open Stitchbook" href="/"/>;
 const data=await resp.json();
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
