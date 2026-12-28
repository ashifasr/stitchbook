import {useState,useEffect} from "react";
import {AlertCircle,AlertTriangle,CalendarDays,ChevronRight,Check,Clock3,ClipboardCheck,PackageOpen,PackageCheck,Shirt,Truck,Undo2,X,RefreshCw,Users,Trash2,Pencil,Download,Activity,ScanEye,Search,Scissors,LayoutGrid} from "lucide-react";
import {Cloth,Step,Roll} from "./art";
import {Picker} from "./forms";
import {type Area,type Book,type Order,type Tab,type Member,type Model,stages,modelInfo,workAreas,titles,workQuantity,low,late,asDate,date,num,fabric,pay,money} from "./model";

type Stage=Order["stage"];
const actions:Record<Stage,string>={
 Cutting:"Send to stitching",Stitching:"Finish stitching",Finishing:"Send to packing",
 Packing:"Mark packed",Delivery:"Mark delivered",Delivered:"Delivered"
};
const clock=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",hour:"numeric",minute:"2-digit",hour12:true});
const stamp=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric"});
function timestamp(iso:string){const time=new Date(iso);return stamp.format(time)+" · "+clock.format(time)}
export function Sync({busy,refresh,offline}:{busy:boolean,refresh:()=>void,offline:boolean}){
 return <button className="sync" disabled={busy} title="Refresh records" aria-label="Refresh records" onClick={refresh}><RefreshCw size={17} className={busy?"spin":""}/><span>{offline?"Retry":busy?"Updating…":"Refresh"}</span></button>
}
export function Specs({row}:{row:Order}){
 const fields=Object.entries(modelInfo(row.model));
 return <section className="specs"><h3><Shirt size={19}/>Model</h3>
  <dl>{fields.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||"Not set"}</dd></div>)}</dl>
 </section>
}
function OrderLabel({row}:{row:Order}){
 return <div className="item"><Cloth type={row.garment}/><div><b>{row.name}</b>{row.buyer&&<small>{row.buyer}</small>}</div></div>
}
function Due({row,day}:{row:Order,day:string}){
 const d=Math.round((+asDate(day)-+asDate(row.due))/86400000);
 return <span className={"job-date "+(late(row,day)?"red":"")}><CalendarDays size={16}/>{date(row.due)}
 {late(row,day)?" · "+d+(d===1?" day":" days")+" late":!d&&row.stage!=="Delivered"?" · Today":""}</span>
}
export function OrderDetail({row,day,area,busy,go,edit}:{row:Order,day:string,area:Area,busy:boolean,go:(s:Stage)=>void,edit:()=>void}){
 const index=stages.indexOf(row.stage);
 const line=area==="stitching"||area==="packing";
 const forward=index<stages.length-1&&(area!=="orders"||index===0);
 return <div className="fields order-detail">
  <OrderLabel row={row}/>
  <div className="job-meta"><strong>{num(row.pieces)} pieces</strong><Due row={row} day={day}/></div>
  <div className="track"><div><span className={"stage static "+row.stage}><Step s={row.stage}/>{row.stage}</span>
   {row.stageAt&&<small>{timestamp(row.stageAt)}</small>}</div>
   <div className="track-bars">{stages.map((s,i)=><span title={s} key={s} className={i<=index?"filled":""}/>)}</div>
  </div>
  <Specs row={row}/>
  {forward&&<button className="primary" disabled={busy} onClick={()=>go(stages[index+1])}><Check size={19}/>{actions[row.stage]}</button>}
  {!line&&<button className="secondary" onClick={edit}><Pencil size={17}/>Edit order</button>}
  {line&&index>0&&<button className="secondary" disabled={busy} onClick={()=>go(stages[index-1])}><Undo2 size={18}/>Return to {stages[index-1].toLowerCase()}</button>}
 </div>
}
export function ConfirmStep({row,target,busy,close,submit}:{row:Order,target:Stage,busy:boolean,close:()=>void,submit:()=>void}){
 const back=stages.indexOf(target)<stages.indexOf(row.stage);
 const text=back?"Return to "+target.toLowerCase():actions[row.stage];
 return <div className="fields">
  <OrderLabel row={row}/>
  <p>{target==="Delivered"?"Confirm that all "+num(row.pieces)+" pieces have been delivered.":"Move all "+num(row.pieces)+" pieces from "+row.stage+" to "+target+"?"}</p>
  <div className="buttons plain"><button className="secondary" disabled={busy} onClick={close}>Cancel</button><button className="primary" onClick={submit} disabled={busy}>{busy?"Saving…":text}</button></div>
 </div>
}
export function Queue({area,rows,day,filter,select,inspect,advance,query,search,busy,download}:{
 area:"stitching"|"packing",rows:Order[],day:string,filter:string,select:(v:string)=>void,inspect:(o:Order)=>void,advance:(o:Order,s:Stage)=>void,query:string,search:(s:string)=>void,busy:boolean,download:()=>void
}){
 const packed=area==="packing";
 const steps:Stage[]=packed?["Packing","Delivery","Delivered"]:["Stitching","Finishing"];
 const label=(s:Stage)=>s==="Delivery"?"Ready for delivery":s;
 const active=rows.filter(r=>r.stage!=="Delivered");
 const work=rows.filter(r=>!filter?r.stage!=="Delivered":filter==="Late orders"?late(r,day):r.stage===filter);
 const visible=work.filter(r=>matchesOrder(r,query)).sort((a,b)=>filter==="Delivered"?(b.stageAt||"").localeCompare(a.stageAt||""):a.due.localeCompare(b.due));
 const [limit,setLimit]=useState(24);
 useEffect(()=>setLimit(24),[filter,query]);
 const overdue=active.filter(o=>late(o,day));
 return <>
 <div className="station-metrics">
  {steps.slice(0,2).map(s=>{
   const r=rows.filter(o=>o.stage===s);
   return <button className="summary" key={s} onClick={()=>select(filter===s?"":s)} aria-pressed={filter===s}>
    <span>{label(s)}<strong>{num(r.length)}</strong><small>{num(r.reduce((n,o)=>n+o.pieces,0))} pieces</small></span>
    <div className={"station-icon "+s}><Step s={s}/></div>
   </button>
  })}
  <button className="summary s2" onClick={()=>select(filter==="Late orders"?"":"Late orders")} aria-pressed={filter==="Late orders"}>
   <span>Late orders<strong>{num(overdue.length)}</strong><small>{num(overdue.reduce((n,o)=>n+o.pieces,0))} pieces</small></span>
   <div className="station-icon overdue"><Clock3/></div>
  </button>
 </div>
 <div className="queue-controls">
  <div className="switch" aria-label="Filter work">{["",...steps].map(s=><button key={s} aria-pressed={s===filter} onClick={()=>select(s)}>{s==="Delivery"?"Delivery":s||"Active"}</button>)}</div>
  <div className="search"><Search size={19}/><input value={query} placeholder="Search orders or buyers" aria-label="Search orders or buyers" onChange={e=>search(e.target.value)}/>{query&&<button className="icon" aria-label="Clear search" onClick={()=>search("")}><X size={16}/></button>}</div>
 </div>
 <div className="queue-count"><span>{filter||"Active orders"} · {num(visible.length)}</span><button onClick={download} disabled={!visible.length}><Download size={16}/>Export CSV</button></div>
 {visible.length?<div className="jobs">{visible.slice(0,limit).map(r=>{
  const details=modelInfo(r.model);
  return <article className="panel job" key={r.id}>
   <div className="job-header"><OrderLabel row={r}/><span className={"stage static "+r.stage}><Step s={r.stage}/>{r.stage}</span></div>
   <div className="job-meta"><strong>{num(r.pieces)} pieces</strong><Due row={r} day={day}/></div>
   {packed?<div className="pack-note"><PackageCheck size={21}/><span>Packing <b>{details.Packing||"Not set"}</b></span></div>:
    <dl className="cut-notes">{Object.entries(details).slice(0,4).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||"Not set"}</dd></div>)}</dl>}
   <div className="job-actions"><button className="secondary" onClick={()=>inspect(r)}><Shirt size={17}/>Model</button>
   {r.stage!=="Delivered"?<button className="primary" disabled={busy} onClick={()=>advance(r,stages[stages.indexOf(r.stage)+1])}><Check size={18}/>{actions[r.stage]}</button>:<span className="completed"><ClipboardCheck size={18}/>{r.stageAt?timestamp(r.stageAt):"Delivered"}</span>}</div>
  </article>
 })}</div>:<div className="panel empty"><PackageOpen size={34}/><h2>{query||filter?"No matching orders":"No active orders"}</h2>
 {query||filter?<button className="secondary" onClick={()=>select("")}>See active orders</button>:<p>{packed?"Orders appear when finishing is complete.":"Orders appear when cutting is complete."}</p>}</div>}
 {visible.length>limit&&<button className="secondary more" onClick={()=>setLimit(v=>v+24)}>Show more</button>}
 </>
}
export function matchesOrder(r:Order,query:string){
 return [r.name,r.buyer,r.stage,...Object.values(modelInfo(r.model))].join(" ").toLowerCase().includes(query.trim().toLowerCase());
}
export function Overview({book,day,jump,viewUploads}:{book:Book,day:string,viewUploads:()=>void,jump:(tab:Tab,filter?:string)=>void}){
 const orders=book.entries.filter(e=>e.kind==="Orders");
 const stock=book.entries.filter(e=>e.kind==="Stock"&&low(e));
 const metres=book.entries.reduce((n,r)=>n+(r.kind==="Fabric"?fabric(r).total:0),0);
 const work=book.entries.filter(e=>e.kind==="Work").filter(e=>e.date===day);
 const wages=book.entries.reduce((n,r)=>n+(r.kind==="Wages"&&r.date===day?pay(r):0),0);
 const [limit,more]=useState(8);
 const events=book.events||[];
 const list=stages.map(stage=>orders.filter(e=>e.stage===stage));
 const max=Math.max(1,...list.map(a=>a.length));
 return <>
  <div className="oversight">
   <section className="panel progress-panel">
    <h2>Orders by stage</h2>
    {stages.map((s,i)=><button key={s} onClick={()=>jump("Orders",s)}>
     <span className={"stage static "+s}><Step s={s}/>{s}</span>
     <span className="rail"><span className={s} style={{width:(list[i].length/max*100)+"%"}}/></span>
     <b>{num(list[i].length)}</b><span className="stage-pieces">{num(list[i].reduce((n,e)=>n+e.pieces,0))} pcs</span>
    </button>)}
   </section>
   <section className="panel numbers"><h2>Unit summary</h2>
    <button onClick={()=>jump("Stock","Low stock")}><i className={stock.length?"overdue":""}><AlertTriangle size={21}/></i><span>Low stock<b className={stock.length?"red":""}>{num(stock.length)} {stock.length===1?"item":"items"}</b></span><ChevronRight/></button>
    <button onClick={()=>jump("Fabric")}><i><Roll/></i><span>Fabric to order<b>{num(metres)} m</b></span><ChevronRight/></button>
    <button className="work-today" onClick={viewUploads}><i><Shirt size={22}/></i><span>Employee work today<b>{num(workQuantity(work.filter(w=>!!w.workerId)))} pieces</b></span><ChevronRight/></button>
    <button onClick={()=>jump("Wages")}><i className="initial"><Users size={21}/></i><span>Today’s wages<b>{money(wages)}</b></span><ChevronRight/></button>
   </section>
  </div>
  <section className="panel events"><h2>Recent updates</h2>
   {events.slice(0,limit).map(e=><div className="activity" key={e.revision}>
    <img src={"/"+e.area+".svg"} alt="" width="37" height="37"/>
    <span><b>{e.description}</b><small>{titles[e.area]} · {e.actor}</small></span><time dateTime={e.at}>{timestamp(e.at)}</time>
   </div>)}
   {!events.length&&<p className="hint">New activity from all five apps will appear here.</p>}
   {events.length>limit&&<button className="secondary more" onClick={()=>more(v=>v+12)}>Show more</button>}
  </section>
 </>
}
