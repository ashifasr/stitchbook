"use client";
import {useEffect,useState} from "react";
import {CalendarDays,ChevronRight,ShieldCheck} from "lucide-react";
import {type Book,areas,titles,nowDay,date,num,late,low} from "./model";
import {Sketch} from "./art";
import {AccountButton} from "./account";

export function Launcher({book:initial,day:start,actor}:{book:Book,day:string,actor:string}){
 const [book,setBook]=useState(initial),[day,setDay]=useState(start),[outdated,setOutdated]=useState(false);
 useEffect(()=>{
  let ended=false;
  async function update(){
   if(document.hidden||ended)return;
   try{
    const resp=await fetch("/api/book?area=owner&revision="+book.revision,{cache:"no-store"});
    if(resp.status===403){window.location.reload();return}
    if(!resp.ok)throw Error();
    const next=await resp.json() as Book&{unchanged?:boolean};
    if(ended)return;
    setDay(nowDay());setOutdated(false);
    if(!next.unchanged)setBook(b=>b.revision<next.revision?next:b);
   }catch{if(!ended)setOutdated(true)}
  }
  const timer=setInterval(update,10000);
  const channel=typeof BroadcastChannel==="undefined"?null:new BroadcastChannel("stitchbook");
  if(channel)channel.onmessage=update;
  document.addEventListener("visibilitychange",update);window.addEventListener("pageshow",update);
  return ()=>{ended=true;clearInterval(timer);channel?.close();document.removeEventListener("visibilitychange",update);window.removeEventListener("pageshow",update)};
 },[book.revision]);

 const orders=book.entries.filter(r=>r.kind==="Orders");
 const count=(stage:string)=>num(orders.filter(r=>r.stage===stage).length);
 const items=[
  {pic:0,info:"Enter orders, set model details and calculate fabric.",summary:count("Cutting")+" in cutting · "+num(book.entries.filter(r=>r.kind==="Fabric").length)+" fabric plans"},
  {pic:1,info:"Check model details, finish garments and send them to packing.",summary:count("Stitching")+" in stitching · "+count("Finishing")+" in finishing"},
  {pic:3,info:"Check packing instructions and confirm deliveries.",summary:count("Packing")+" in packing · "+count("Delivery")+" ready for delivery"},
  {pic:4,info:"Monitor all stages, manage stock, review wages and set team access.",summary:num(orders.filter(o=>late(o,day)).length)+" late orders · "+num(book.entries.filter(e=>e.kind==="Stock"&&low(e)).length)+" low-stock items"}
 ];
 return <>
  <header className="mast"><div className="hub-header wrap"><div className="brand"><img src="/favicon.svg" alt="" width="40" height="40"/>Stitchbook</div><div className="header-tools"><span className="owner-label"><ShieldCheck size={19}/>Owner access</span><AccountButton name={actor} owner showName/></div></div></header>
  <main className="hub wrap">
   <div className="topline"><div className="title"><h1>Production apps</h1>{book.samples&&<span className="sample">Sample data</span>}</div><span className="calendar"><CalendarDays size={18}/>{date(day,"full")}</span></div>
   {outdated&&<p role="alert" className="error">Counts may be out of date. Check your connection.</p>}
   <div className="app-links">{areas.filter(a=>a!=="employees").map((area,i)=><a href={"/"+area} key={area} className={"app-link panel "+area}>
    <div><div className="app-label"><img src={"/"+area+".svg"} width="31" height="31" alt=""/><h2>{area==="owner"?"Owner dashboard":titles[area]}</h2></div><p>{items[i].info}</p></div>
    <Sketch n={items[i].pic}/><div className="app-counts">{items[i].summary}<ChevronRight size={18}/></div>
   </a>)}</div>
  </main>
 </>
}
