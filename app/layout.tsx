import type {Metadata,Viewport} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Stitchbook | Garment Production",description:"Orders, fabric calculations, wages and stock for your garment unit.",icons:{icon:"/favicon.svg"}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#ffffff",viewportFit:"cover"};
export default function Root({children}:{children:React.ReactNode}){return <html lang="en-IN"><body>{children}</body></html>}
