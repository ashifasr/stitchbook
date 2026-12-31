import {redirectToSignIn} from "@netlify/access";
import {getStore} from "@netlify/blobs";
import {api} from "../compiled/server.mjs";
import {workspaceStore,pollingCache} from "../postgres.mjs";

export const config={path:"/api/*"};
export default async function stitchbook(request,context){
  const production=context.site?.url||process.env.URL;
  const forbidden=error=>Response.json({error},{status:403,headers:{"Cache-Control":"private, no-store"}});
  if(!production || new URL(production).origin!==new URL(request.url).origin)
    return forbidden("Use the official Stitchbook address.");
  const user=context.user;
  const url=new URL(request.url);
  // Start the team flow with a browser navigation, never a background fetch.
  if(url.pathname==="/api/team-sign-in"){
    if(request.method!=="GET")return forbidden("Open Stitchbook to sign in.");
    const area=url.searchParams.get("area");
    const path=["orders","stitching","packing","owner","employees"].includes(area)?"/"+area+"/":"/";
    if(!user)return redirectToSignIn({redirectPath:path});
    if(!user.id||user.expiresAt&&new Date(user.expiresAt).getTime()<=Date.now())
      return forbidden("Your team session has expired. Sign in to Netlify again.");
    return new Response(null,{status:303,headers:{Location:path,"Cache-Control":"private, no-store"}});
  }
  if(user&&(!user.id||user.expiresAt&&new Date(user.expiresAt).getTime()<=Date.now()))
    return forbidden("Your team login has expired. Sign in again.");
  const store=workspaceStore();
  return api(request,{
    store,
    polls:pollingCache(()=>getStore({name:"stitchbook-refresh",consistency:"strong"})),
    verifiedUser:()=>user?{id:user.id,email:user.email,team:true}:null
  });
}
