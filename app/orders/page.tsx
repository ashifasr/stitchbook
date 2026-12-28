import AppScreen from "../screen";
export const dynamic="force-dynamic";
export const metadata={title:"Orders & Fabric | Stitchbook",manifest:"/orders.webmanifest",appleWebApp:{capable:true,title:"Orders"},icons:{icon:"/orders.svg",apple:"/orders-192.png"}};
export default function Orders(){return <AppScreen area="orders"/>}
