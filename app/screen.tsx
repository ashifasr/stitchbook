import {currentAccount,readBook} from "../db/book";
import {activeAccess} from "../db/accounts";
import {AccountButton,MemberGate} from "./account";
import {permitted,project} from "../db/policy";
import {nowDay,titles,type Area,type Book} from "./model";
import Workspace from "./workspace";
import {chatGPTSignInPath,chatGPTSignOutPath} from "./chatgpt-auth";
import {redirect} from "next/navigation";
import {headers} from "next/headers";
import {Launcher} from "./launcher";

export default async function AppScreen({area}:{area?:Area}){
 const link=area?"/"+area:"/";
 if(process.env.NODE_ENV!=="development"&&!(await headers()).get("oai-authenticated-user-id"))return <main className="offline"><h1>Stitchbook</h1><a href={chatGPTSignInPath(link)} target="_top" className="primary">Sign in to continue</a></main>;
 const account=await currentAccount();
 if(!account)return <main className="offline"><h1>Stitchbook</h1><p>We could not load this workspace. Check your site access.</p><a href={link} className="secondary">Try again</a></main>;
 if(area==="employees"&&account.subject===account.owner)return <main className="offline employee-restricted">
  <img src="/employees.svg" width={48} height={48} alt=""/>
  <h1>Employees only</h1>
  <p>This account belongs to the unit owner. Use an employee account to record daily work.</p>
  <a href="/owner" className="primary">Open owner dashboard</a>
  <a href={chatGPTSignOutPath(link)} target="_top" className="switch-person">Use a different ChatGPT account</a>
 </main>;
 const user=activeAccess(account);
 if(!user)return <MemberGate area={area} owner={account.subject===account.owner} removed={account.removed} existing={!!account.profile} invited={!!account.member} signOut={chatGPTSignOutPath(link)}/>;
 if(!area&&user.role!=="owner")redirect("/"+user.role);
 if(area&&!permitted(user,area))return <main className="offline"><AccountButton name={user.actor} owner={false} showName/><h1>App access</h1><p>Your account is assigned to {titles[user.role]}.</p><a href={"/"+user.role} className="primary">Open my app</a></main>;
 let book:Book;
 try{book=await readBook(user.owner,area==="owner")}catch{return <main className="offline"><h1>Stitchbook</h1><p>Could not load your records.</p><a href={link} className="primary">Try again</a></main>}
 if(!area)return <Launcher actor={user.actor} book={book} day={nowDay()}/>;
 return <Workspace area={area} isOwner={user.role==="owner"} actor={user.actor} role={user.role} initial={project(book,area,user)} day={nowDay()}/>;
}
