import {getStore} from "@netlify/blobs";
import {employeeAccess} from "../compiled/server.mjs";
import {workspaceStore,pollingCache} from "../postgres.mjs";

export const config={path:"/auth/employee",rateLimit:{windowLimit:20,windowSize:60,aggregateBy:["ip","domain"]}};
export default async function connectEmployee(request,context){
  const origin=context.site?.url||process.env.URL;
  if(!origin||new URL(origin).origin!==new URL(request.url).origin||context.user)
    return Response.json({error:"Open this link on the employee’s own phone. Owner access stays separate."},{status:403,headers:{"Cache-Control":"private, no-store"}});
  return employeeAccess(request,{
    store:workspaceStore(),
    polls:pollingCache(()=>getStore({name:"stitchbook-refresh",consistency:"strong"}))
  });
}
