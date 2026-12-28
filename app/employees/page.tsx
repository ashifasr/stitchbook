import AppScreen from "../screen";
export const dynamic="force-dynamic";
export const metadata={title:"Employees | Stitchbook",description:"Record daily stitching work and track completed pieces.",manifest:"/employees.webmanifest",appleWebApp:{capable:true,title:"Employees"},icons:{icon:"/employees.svg",apple:"/employees-192.png"}};
export default function Employees(){return <AppScreen area="employees"/>}

