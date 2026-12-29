import {getStore} from "@netlify/blobs";
import {api} from "../compiled/server.mjs";
import {workspaceStore,pollingCache} from "../postgres.mjs";
import {transferPage} from "../private-transfer.mjs";

export const config={path:"/api/*"};
export default async function stitchbook(request,context){
  const production=context.site?.url||process.env.URL;
  const forbidden=error=>Response.json({error},{status:403,headers:{"Cache-Control":"private, no-store"}});
  if(!production || new URL(production).host!==new URL(request.url).host)
    return forbidden("Use the official Stitchbook address.");
  // Only Netlify's verified team session can enter any app or import data.
  const user=context.user;
  if(!user?.id||user.expiresAt&&new Date(user.expiresAt).getTime()<=Date.now())
    return forbidden("Sign in to your Netlify team first.");
  const store=workspaceStore();
  if(new URL(request.url).pathname==="/api/move")return transferPage(request,user,store);
  return api(request,{
    store,
    polls:pollingCache(()=>getStore({name:"stitchbook-refresh",consistency:"strong"})),
    verifiedUser:()=>({id:user.id,email:user.email,team:true})
  });
}
