import {CircleCheck,Package,Scissors,Truck} from "lucide-react";
import type {Order,Garment} from "./model";
export function Roll({size=22}:{size?:number}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
 <path d="M3 15.6 12.7 4c1.8-2.1 5.6-2.1 7.4.4 1.4 2.1 1.2 4.5-.4 6.3l-6 7M7 21h10.4l4-5.1h-6.2"/>
 <path d="M7 21a3.7 3.7 0 0 1-3.6-5.7c1.4-2.1 4.2-2.6 6.2-.9 2.6 2.1 1 6.6-2.6 6.6Zm.4-3.7h-.1"/></svg>
}
export function Step({s}:{s:Order["stage"]}){
 if(s==="Cutting")return <Scissors size={17}/>;
 if(s==="Packing")return <Package size={17}/>;
 if(s==="Delivery")return <Truck size={17}/>;
 if(s==="Delivered")return <CircleCheck size={17}/>;
 return <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.85" aria-hidden>
 {s==="Stitching"?<path d="M4 5.8h13a2 2 0 0 1 2 2V18H14v-6.6a1.9 1.9 0 0 0-2-1.9H8v3H3v-5a1.7 1.7 0 0 1 1-1.7ZM20 8.5h1.5v4H20M5.5 13v3M11 5.6V3h4v2.6M2 18h19v3H2zM5.4 8.5h.2m10.8.1v1"/>:<path d="M3 18.8a9 9 0 0 1 9-9h7.5L21 19H3ZM8 5h9a2 2 0 0 1 1.9 1.5l.8 3.6M3.6 16h16.9M15 13h.1m-3 0h.1"/>}
 </svg>
}
export function Sketch({n}:{n:number}){
 const [stroke,soft,mid,rich]=[
 ["#116961","#e0f7f1","#97e1d0","#41b6a5"],["#4659a9","#e9ecff","#c2cdff","#8a9af6"],
 ["#b93d43","#ffebea","#ffa19c","#ff8581"],["#25794e","#e3f6eb","#b5eac4","#71cc93"],["#284d83","#e2eeff","#9dc4f4","#548ed7"],["#a34827","#fff1e2","#ffc999","#f7965b"]
 ][n];
 return <svg viewBox="0 0 112 98" className="sketch" stroke={stroke} fill="none" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
 <path d="M16 50c0-20 20-37 43-37s42 14 42 39c0 20-15 35-46 35S16 76 16 50Z" fill={soft} stroke="none"/>
 <ellipse cx="56" cy="86" rx="40" ry="3.7" fill={mid} opacity=".57" stroke="none"/>
 {n===5&&<>
  <g transform="rotate(-6 46 48)">
   <path d="M34 19 20 24 8 40l14 10 6-6v32q17 5 42 0V44l6 6 13-10-11-16-15-5-5-5H39Z" fill={mid}/>
   <path d="M23 49 28 32v12M71 45l-1-13 6 17M15 35l10 7M72 42l10-7" fill={rich}/>
   <path d="M42 15h14l-7 16Z" fill="#fff"/>
   <path d="m34 19 4-6 11 17-11 5Zm29 0-4-6-10 17 11 5Z" fill="#fffaf3"/>
   <path d="M47 31v47m5-47v47" strokeWidth="1.4"/>
   <path d="M56 38h10v10l-5 3-5-3Z" fill={soft}/>
   <path d="M30 72q17 5 37 0M32 38v30" strokeDasharray="2 4" strokeWidth="1.3"/>
  </g>
  <g transform="rotate(8 80 62)">
   <rect x="62" y="39" width="36" height="46" rx="4" fill={rich}/>
   <rect x="66" y="43" width="28" height="38" rx="1.5" fill="#fff"/>
   <rect x="72" y="36" width="16" height="9" rx="3" fill={mid}/>
   <path d="m70 54 2 2 4-5m-6 12 2 2 4-5m-6 12 2 2 4-5" strokeWidth="2.2"/>
   <path d="M80 54h9m-9 9h9m-9 9h7" strokeWidth="2" stroke={rich}/>
  </g>
  <path d="M94 17v9m-4-4.5h8M13 60v6m-3-3h6" stroke={rich}/>
 </>}
 {n===4&&<>
  <rect x="13" y="17" width="84" height="55" rx="6" fill={mid}/>
  <rect x="18" y="22" width="74" height="43" rx="3" fill="white"/>
  <path d="M45 72h20l4 11H41ZM35 84h40" fill={mid}/>
  <path d="M26 57V44h8v13Zm14 0V36h8v21Zm14 0V29h8v28Z" fill={rich}/>
  <path d="M69 35h15m-15 7h11m-11 7h15" strokeWidth="2.5" stroke={mid}/>
  <circle cx="83" cy="66" r="17" fill="#f9fbff"/><circle cx="83" cy="60" r="5" fill={mid}/>
  <path d="M73 77c1-13 19-13 20 0" fill={mid}/>
  <path d="M15 6v6m-3-3h6m81 30v8m-4-4h8" stroke={rich}/>
 </>}
 {n===0&&<>
  <g transform="rotate(-9 52 53)">
   <rect x="30" y="19" width="50" height="65" rx="5" fill={rich}/><rect x="27" y="17" width="50" height="65" rx="5" fill={mid}/>
   <path d="M33 24h38v43l-9 9H33Z" fill="#fff" strokeWidth="1.4"/><path d="M62 76v-9h9" fill={soft}/>
   <path d="M43 15h4a5 5 0 0 1 10 0h4a3 3 0 0 1 3 3v5H40v-5a3 3 0 0 1 3-3Z" fill={rich}/>
   <path d="M52 15v.5" strokeWidth="2.8"/>
   {[34,46,58].map(y=><g key={y}><path d={'M38 '+y+'l2.3 2.4 4-4.6'} strokeWidth="2.3"/><path d={'M49 '+y+'h15'} strokeWidth="2.2" stroke={rich}/></g>)}
  </g>
  <g transform="rotate(28 81 56)">
   <path d="M77 34a4.4 4.4 0 0 1 8.8 0v37l-4.4 9-4.4-9z" fill="#fff1bf"/>
   <path d="M77 37v34l4.5-1.1 4.3 1.1V37z" fill={mid}/><path d="M81.4 42v24" strokeWidth="1.3" stroke={rich}/>
  </g>
  <path d="M84 13v7m-3.5-3.5h7M13 46v5m-2.5-2.5h5" stroke={rich}/>
 </>}
 {n===1&&<>
  <path d="M84 35h9q3 0 3 3v16q0 3-3 3h-9Z" fill={rich}/>
  <path d="M91 36v19M44 28V17M41 17h6" strokeWidth="2.2"/>
  <path d="M59 15h12v13H59Z" fill={rich}/><path d="M57 15h16m-16 12h16m-13-8h9m-9 4h9" strokeWidth="1.6"/>
  <path d="M27 58v12M23 70h9M21 52h12v6H21Z" fill="#fff"/>
  <path d="M17 33q0-7 7-7h53q10 0 10 10v38H58V52q0-7-7-7H37v9H17Z" fill={rich}/>
  <path d="M17 33q0-7 7-7h48q10 0 10 10v38H58V52q0-7-7-7H37v8H17Z" fill={mid}/>
  <path d="M17 37h65M18 48h18" strokeWidth="1.4"/><path d="M39 32h18m-35 0h4" strokeWidth="3" stroke={rich}/>
  <circle cx="70" cy="49" r="6.4" fill="white"/><path d="m70 49 2-3m-7 15h10m-10 4h10"/>
  <rect x="12" y="73" width="81" height="11" rx="3.6" fill={mid}/><path d="M14 77h77" strokeWidth="1.4"/>
  <path d="M20 72h23l-3 13H12q7-5 8-13Z" fill="#fff"/>
  <path d="M31 75l-2 8M39 16H26q-6 0-6 6v3" strokeWidth="1.4" strokeDasharray="1.3 3"/>
  <path d="M94 17v8m-4-4h8M10 57v6m-3-3h6" stroke={rich}/>
 </>}
 {n===2&&<>
  <g transform="rotate(9 54 54)">
   <path d="M34 71 29 84l11-8m32-2 8 9-3-14" fill={mid} strokeWidth="2.5"/>
   <path d="M54 25V15m-6-.5h12m-27 17-5-8m48 7 5-8" strokeWidth="3.3"/>
   <path d="M18 34A12.8 12.8 0 0 1 38 18ZM69 18a12.8 12.8 0 0 1 20 16Z" fill={rich}/>
   <circle cx="54" cy="52" r="30" fill={mid}/><circle cx="54" cy="52" r="24" fill="#fff"/>
   <path d="M54 32v2m0 36v2M34 52h2m36 0h2" strokeWidth="2.4"/>
   <path d="M54 38v14l11 5" strokeWidth="3"/><circle cx="54" cy="52" r="2.1" fill={stroke}/>
  </g>
  <path d="M14 31q-4-7 2-13m-9 6 1-4m85 4q7 3 8 11m-3-17 5 5M16 56v7m-3.5-3.5h7" stroke={rich} strokeWidth="2"/>
 </>}
 {n===3&&<>
  <path d="m22 31 32-15 32 14-33 16Z" fill={soft}/><path d="m22 31 31 15v37L22 68Z" fill={mid}/>
  <path d="m53 46 33-16v37L53 83Z" fill={rich}/><path d="m34 25 8-3.5 31 15V50l-8 4V40Z" fill="white" strokeWidth="1.5"/>
  <path d="M29 61l14 7m-14-12 9 4.5" strokeWidth="2.1"/>
  <circle cx="82" cy="68" r="17.5" fill="white" strokeWidth="1.4"/><circle cx="82" cy="68" r="14.6" fill="#38ab70" stroke="none"/>
  <path d="m75 68 5 5 9-10" stroke="white" strokeWidth="3.6"/><path d="M86 10v9m-4.5-4.5h9M12 53v6m-3-3h6" stroke={rich} strokeWidth="2"/>
 </>}
 </svg>
}
const colors:Record<Garment,string[]>={
 Polo:["#e8f1ff","#78aaf2","#315d9f","#5587d1"],Kurta:["#ffeaee","#f2879d","#b03959","#e2617a"],
 Shirt:["#e1f5ed","#83cfb2","#2c7b65","#50ac8d"],Jeans:["#e6ebf7","#5a7ab5","#284574","#3d5c94"],
 "T-shirt":["#fff1d8","#ffc764","#aa681b","#ee9f34"],Dress:["#f1eaff","#b79bef","#6f4ea4","#9678d4"],
 Hoodie:["#ffecdf","#f4a46e","#9d5426","#d37b44"],Trousers:["#f6f0e3","#d3b781","#836941","#b49867"],
 Other:["#e6f3f4","#81c5c9","#31636d","#4c969f"]
};
export function Cloth({type}:{type:Garment}){
 const [bg,base,line,shade]=colors[type];
 return <span className="cloth" style={{background:bg}} aria-hidden>
 <svg viewBox="0 0 48 48" fill={base} stroke={line} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
 {type==="Jeans"||type==="Trousers"?<>
  <path d="M14 4h20l2.5 39H27l-3-24-3 24h-9.5Z"/><path fill={shade} d="m14 4-.3 4h20.6L34 4ZM12 40h9v3h-9Zm15 0h9v3h-9Z"/>
  <path fill="none" d="M14 15q5-1 6-7m14 7q-5-1-6-7m-4 0v10l2-2V8M18 5v2m12-2v2"/>
  <path d="M15 17 14 38m19-21 1 21" stroke="white" opacity=".6" strokeDasharray="1 2" strokeWidth="1"/>
 </>:type==="Kurta"||type==="Dress"?<>
  <path d={type==="Dress"?"M18 7l-7 3-5 10 7 3 4-6 1 4L8 40q16 6 32 0L30 21l1-4 4 6 7-3-5-10-7-3Z":"M18 6 10 9 4 26l7 2 5-13-1 13-3 14h24l-3-14-1-13 5 13 7-2-6-17-8-3Z"}/>
  <path d="M18 6q6-2 12 0c-1 9-11 9-12 0Z" fill={bg}/>
  <path d={type==="Dress"?"M18 20h12v3H18Z":"m24 13 0 9M14 38h20m-23-13-5-2m31 2 5-2"} strokeWidth="1.2" fill={shade}/>
  <path d="m17 34 2-9m12 9-2-9" fill="none" stroke={shade}/><path d="M16 40h16M24 14v7" stroke="white" strokeDasharray="1 2.5" strokeWidth="1.3"/>
 </>:type==="Hoodie"?<>
  <path d="M16 11Q15 3 24 3t8 8l6 3 6 23-7 2-4-14 1 17H14l1-17-4 14-7-2 6-23Z"/>
  <path d="M16 11q8-12 16 0l-8 6ZM20 27h8l3 8H17Z" fill={shade}/><path d="M21 16v7m6-7v7M15 39h18" fill="none"/>
 </>:<>
  <path d="M17 7 9 10 3 21l8 4 3-5-1 21h22l-1-21 3 5 8-4-6-11-8-3Z"/>
  <path d="M14 20 12 12m22 8 2-8M5 18l7 4m31-4-7 4M14 38h20" stroke={shade} fill="none" strokeWidth="1.6"/>
  {type==="Polo"||type==="Shirt"?<>
   <path d="M17 7 19 5h10l2 2-7 7Z" fill={line}/><path d="m17 7 2-2 5 8-6 2-2-7Zm14 0-2-2-5 8 6 2 2-7Z" fill={shade}/>
   <path d={type==="Polo"?"M24 14v8":"M24 14v26m4-21h5v4l-2.5 1-2.5-1Z"} strokeWidth="1.1"/>
   <path d={type==="Polo"?"M24 16v5":"M24 16v22"} strokeDasharray=".5 4" stroke="white"/>
  </>:<><path d="M17 7q7-3 14 0c-1 9-13 9-14 0Z" fill={shade}/><path d="M19 7h10q-5 7-10 0Z" strokeWidth=".75" fill={bg}/></>}
  <path d="M16 31v4m16-5v5" stroke={shade}/>
 </>}
 </svg></span>
}
