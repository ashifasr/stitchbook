import {getUser} from "@netlify/identity";
import {getStore} from "@netlify/blobs";
import {api} from "../compiled/server.mjs";

export const config={path:"/api/*"};
export default async function stitchbook(request,context){
  const production=context.site?.url||process.env.URL;
  if(!production || new URL(production).host!==new URL(request.url).host)
    return Response.json({error:"Use the official Stitchbook address."},{status:403,headers:{"Cache-Control":"private, no-store"}});
  return api(request,{
    store:getStore({name:"stitchbook",consistency:"strong"}),
    verifiedUser:()=>getUser(),
    proof:process.env.STITCHBOOK_IMPORT_SHA256
  });
}
