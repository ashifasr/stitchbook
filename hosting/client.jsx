import {createRoot} from "react-dom/client";
import {useState} from "react";
import {Mail,LockKeyhole,ArrowRight,ShieldCheck,Eye,EyeOff} from "lucide-react";
import {getUser,login,signup,logout,requestPasswordRecovery,handleAuthCallback,updateUser,acceptInvite} from "@netlify/identity";
import {areas,titles} from "../app/model";
import {MemberGate} from "../app/account";
import {Launcher} from "../app/launcher";
import Workspace from "../app/workspace";

const root=createRoot(document.querySelector("#app"));
const area=areas.find(a=>location.pathname.replace(/\/$/,"")==="/"+a);
const signOut=location.pathname+"?signout=1";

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

function SignIn({start="login",invite,problem=""}){
 const [mode,setMode]=useState(start),[email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [error,fail]=useState(problem),[show,showPassword]=useState(false),[busy,wait]=useState(false);
 const registering=mode==="signup",reset=mode==="reset",forgot=mode==="forgot",sent=mode==="sent";
 function change(next){setMode(next);setPassword("");fail("");showPassword(false)}
 async function go(event){
  event.preventDefault();
  if(busy)return;
  fail("");wait(true);
  try{
   if(forgot){
    await requestPasswordRecovery(email.trim());change("sent");return;
   }
   if(reset){
    if(invite)await acceptInvite(invite,password);else await updateUser({password});
   }else if(registering){
    await signup(email.trim(),password);
    if(!await getUser()){change("sent");return}
   }else await login(email.trim(),password);
   location.replace(location.pathname);
  }catch{
   fail(forgot?"Could not request a link. Check the email and try again.":reset?"The link may have expired. Request a new link.":registering?"Could not sign up. If you already have an account, choose Log in.":"Check your email and password. Confirm your email first if you just signed up.");
  }finally{wait(false)}
 }
 if(sent)return <Card><h1>Check your email</h1><p className="hint">Open the link in your email to continue. Check the spam folder if you don’t see it.</p><button className="primary net-action" onClick={()=>change("login")}>Back to login</button></Card>;
 return <Card>
  <h1>{reset?"Set a password":forgot?"Reset your password":registering?"Create your login":"Welcome back"}</h1>
  <p className="hint">{reset?"Use at least 10 characters.":forgot?"Enter your email to get a reset link.":registering?"Use the email registered with your unit. We’ll send a link to confirm it.":"First time here after the move? Choose Sign up with your original Stitchbook email."}</p>
  {!forgot&&!reset&&<div className="switch account-tabs">
   <button disabled={busy} aria-pressed={!registering} onClick={()=>change("login")}>Log in</button>
   <button disabled={busy} aria-pressed={registering} onClick={()=>change("signup")}>Sign up</button>
  </div>}
  <form className="fields access-fields" method="post" onSubmit={go}>
   {!reset&&<label>Email address<span className="access-input"><Mail size={19}/><input type="email" name="email" autoComplete="username" value={email} placeholder="Your work email" required maxLength={254} onChange={e=>setEmail(e.target.value)}/></span></label>}
   {!forgot&&<label>Password<span className="access-input"><LockKeyhole size={19}/><input required className="net-password" name="password" type={show?"text":"password"} autoComplete={registering||reset?"new-password":"current-password"} placeholder={registering||reset?"At least 10 characters":"Enter password"} minLength={registering||reset?10:1} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/>
    <button type="button" aria-label={show?"Hide password":"Show password"} onClick={()=>showPassword(!show)}>{show?<EyeOff size={20}/>:<Eye size={20}/>}</button></span></label>}
   {error&&<p role="alert" className="error">{error}</p>}
   <button disabled={busy} type="submit" className="primary">{busy?"Please wait…":forgot?"Send reset link":registering?"Sign up":reset?"Save password":"Log in"}<ArrowRight size={19}/></button>
   {!registering&&<button type="button" className="switch-person" disabled={busy} onClick={()=>change(forgot||reset?"login":"forgot")}>{forgot||reset?"Back to login":"Forgot password?"}</button>}
  </form>
 </Card>;
}

function Message({title,body,href=location.pathname,action="Try again",switchAccount=false}){
 return <Card><h1>{title}</h1><p className="hint">{body}</p><a className="primary net-action" href={href}>{action}</a>
  {switchAccount&&<a className="switch-person net-switch" href={signOut}>Use a different email</a>}</Card>;
}

async function open(){
 if(new URLSearchParams(location.search).has("signout")){
  await logout();location.replace(location.pathname);return;
 }
 let result;
 try{result=await handleAuthCallback()}
 catch{history.replaceState(null,"",location.pathname);return <SignIn problem="This link is invalid or has expired. Request a new link."/>}
 if(result?.type==="recovery"||result?.type==="invite")return <SignIn start="reset" invite={result.token}/>;
 if(!await getUser())return <SignIn/>;
 const resp=await fetch("/api/screen?area="+(area||""),{cache:"no-store"});
 if(resp.status===403)return <Message title="Check your login" body="Confirm your email, then log in again with the email registered with your unit." href={signOut} action="Return to login"/>;
 const data=await resp.json();
 if(!resp.ok)return <Message title="Workspace unavailable" body={data.error} switchAccount/>;
 if(data.mode==="restricted")return <Message title="Employees only" body="Use an employee account to record daily work." href="/owner" action="Open owner dashboard" switchAccount/>;
 if(data.mode==="unassigned")return <Message title={data.removed?"Account deleted":"Ask your owner for access"} body="Ask the owner to assign your email in Employee details. Then check again." action="Check access" switchAccount/>;
 if(data.mode==="profile")return <MemberGate {...data} area={area} signOut={signOut}/>;
 if(data.mode==="assigned"){location.replace("/"+data.role);return}
 if(data.mode!=="app")throw Error("Unknown screen");
 if(!area)return <Launcher actor={data.actor} book={data.book} day={data.day}/>;
 return <Workspace area={area} isOwner={data.role==="owner"} actor={data.actor} role={data.role} initial={data.book} day={data.day}/>;
}
open().then(page=>{if(page)root.render(page)}).catch(()=>root.render(<Message title="Could not connect" body="Check your internet connection and try again."/>));
