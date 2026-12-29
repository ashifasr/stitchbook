"use client";
import {useState,useEffect,useRef,type ReactNode} from "react";
import {LayoutGrid,LayoutDashboard,UsersRound,Shirt as ModelIcon,Download,ClipboardList,Wallet,Package,CloudDownload,CalendarDays,Plus,Minus,X,Search,ListFilter,ArrowDownWideNarrow,Pencil,Trash2,AlertCircle,AlertTriangle,CheckCircle2,LoaderCircle,Users,IndianRupee,Shirt,Layers,Ruler,Scissors,Boxes,PackageCheck,PackageOpen,FileQuestion} from "lucide-react";
import {AccountButton} from "./account";
import {DailyWork,WorkForm} from "./daily-work";
import {PeriodSelector} from "./period";
import {Team} from "./team";
import {Workers} from "./people";
import {OwnerWork,UploadWage,type WageSelection} from "./owner-work";
import {Queue,Overview,Sync,OrderDetail,ConfirmStep,matchesOrder} from "./production";
import {Adjust,download,Backup,Confirm,Editor,Modal,Picker,labels} from "./forms";
import {Cloth,Step,Roll,Sketch} from "./art";
import {titles,payrollLabels,canRetry,wageMatches,csv,type Area,tabs,stages,types,nowDay,asDate,date,range,key,num,money,late,low,fabric,pay,byWorker,type Book,type Work,type Change,type Tab,type Row,type Order,type Fabric,type Stock,type Wage,type Period} from "./model";
type Stage=Order["stage"];
type Dialog={type:"workers"}|({type:"rate"}&WageSelection)|{type:"work",row:Work}|{type:"detail",row:Order}|{type:"step",row:Order,target:Stage}|{type:"team"}|{type:"edit",row?:Row}|{type:"delete",row:Row}|{type:"clear"}|{type:"adjust",row:Stock,positive:boolean}|{type:"backup"};
const icons={Overview:LayoutDashboard,Orders:ClipboardList,Fabric:Roll,Wages:Wallet,Stock:Package};
const heading={
 Orders:["Order / Buyer","Pieces","Due date","Stage","Actions"],
 Fabric:["Style name","Pieces","Metres / piece","Wastage","Total to order","Actions"],
 Wages:["Worker","Date","Pieces","Rate / piece","Wage","Actions"],
 Stock:["Item","Quantity","Minimum level","Status","Update stock","Actions"]
};
const sorts={Orders:["Newest first","Due date","Most pieces","Name A–Z","Oldest first"],Fabric:["Newest first","Name A–Z","Most pieces","Oldest first"],Wages:["Latest date","Earliest date","Name A–Z","Most pieces"],Stock:["Newest first","Name A–Z","Low stock first","Oldest first"]};
const groupLabels=["Total orders","In production","Late orders","Delivered"];
const allStages=["All stages","In production","Late orders",...stages];
const stockFilters=["All items","Low stock","In stock",...types];
function filterOrders(o:Order,filter:string,d:string){return !filter||filter===o.stage||(filter==="In production"&&o.stage!=="Delivered")||(filter==="Late orders"&&late(o,d))}
function filterStock(o:Stock,filter:string){return !filter||filter===o.category||(filter==="Low stock"&&low(o))||(filter==="In stock"&&!low(o))}
function sorted(rows:Row[],sort:string){
 if(sort==="Oldest first")return rows.reverse();
 if(sort==="Name A–Z")return rows.sort((a,b)=>a.name.localeCompare(b.name));
 if(sort==="Most pieces")return rows.sort((a,b)=>"pieces" in a&&"pieces" in b?b.pieces-a.pieces:0);
 if(sort==="Due date")return (rows as Order[]).sort((a,b)=>a.due.localeCompare(b.due));
 if(sort==="Latest date"||sort==="Earliest date")return (rows as Wage[]).sort((a,b)=>a.date.localeCompare(b.date)*(sort==="Latest date"?-1:1));
 if(sort==="Low stock first")return (rows as Stock[]).sort((a,b)=>Number(low(b))-Number(low(a)));
 return rows;
}
function Header({tab,area,isOwner,role,actor,navigate,backup,overview,home}:{actor:string,tab:Tab,area:Area,isOwner:boolean,role:Area,navigate:(t:Tab)=>void,backup:()=>void,overview:boolean,home:()=>void}){
 const nav:(Tab|"Overview")[]=area==="owner"?["Overview",...tabs]:area==="orders"?["Orders","Fabric"]:[];
 return <header className={"mast top-"+area}><div className={"wrap bar"+(!nav.length?" no-nav":"")}>
  <a className="brand" href={isOwner?"/":"/"+area}><img src="/favicon.svg" alt="" width="40" height="40"/>Stitchbook</a>
  {!!nav.length&&<nav aria-label={titles[area]}>{nav.map(t=>{const Icon=icons[t];return <button key={t} onClick={()=>t==="Overview"?home():navigate(t)} aria-current={(overview?t==="Overview":tab===t)?"page":undefined}><Icon size={20}/>{t}</button>})}</nav>}
  <div className="header-tools">
   {!isOwner&&area!=="employees"&&<a href="/employees" className="secondary app-btn"><Shirt size={18}/>My work</a>}
   {area==="employees"&&!isOwner&&role!=="employees"&&<a href={"/"+role} className="secondary app-btn work-return"><ClipboardList size={18}/>My team</a>}
   {isOwner&&<a href="/" className="secondary app-btn"><LayoutGrid size={18}/>Apps</a>}
   {area==="owner"&&<button className="secondary backup-btn" onClick={backup}><CloudDownload size={19}/>Backup</button>}
   <AccountButton name={actor} owner={isOwner} showName={area==="employees"}/>
  </div>
 </div></header>
}
function Totals({tab,rows,today,filter,select}:{tab:Tab,rows:Row[],today:string,filter:string,select:(s:string)=>void}){
 if(tab==="Orders"){
  return <section className="summaries" aria-label="Order totals">{groupLabels.map((label,i)=>{
   const active=filter===label;
   const count=i===0?rows.length:rows.filter(r=>r.kind==="Orders"&&filterOrders(r,label,today)).length;
   return <button key={label} className={"summary s"+i} aria-pressed={i===0?!filter:active} onClick={()=>select(i&&!active?label:"")}>
    <span>{label}<strong>{num(count)}</strong></span><Sketch n={i}/>
   </button>
  })}</section>
 }
 const items: {name:string,value:string,icon:ReactNode,filter?:string}[]=[];
 if(tab==="Fabric"){
  const r=rows as Fabric[];
  items.push({name:"Calculations",value:num(r.length),icon:<Layers/>},{name:"Total wastage",value:num(r.reduce((n,e)=>n+fabric(e).extra,0))+" m",icon:<Scissors/>},{name:"Fabric to order",value:num(r.reduce((n,e)=>n+fabric(e).total,0))+" m",icon:<Ruler/>})
 }else if(tab==="Stock"){
  const n=(rows as Stock[]).filter(low).length;
  items.push({name:"Total items",value:num(rows.length),icon:<Boxes/>,filter:""},{name:"In stock",value:num(rows.length-n),icon:<PackageCheck/>,filter:"In stock"},{name:"Low stock",value:num(n),icon:<AlertTriangle/>,filter:"Low stock"})
 }else{
  const r=rows as Wage[];
  items.push({name:"Workers",value:num(byWorker(r).length),icon:<Users/>},{name:"Pieces completed",value:num(r.reduce((t,w)=>t+w.pieces,0)),icon:<Shirt/>},{name:"Total wages",value:money(r.reduce((n,e)=>n+pay(e),0)),icon:<IndianRupee/>})
 }
 return <section className={"summaries details "+tab} aria-label={tab+" totals"}>{items.map((a,i)=>{
  const content=<><span>{a.name}<strong>{a.value}</strong></span><i>{a.icon}</i></>;
  return a.filter!==undefined?<button key={a.name} className={"summary s"+i} aria-pressed={filter===a.filter} onClick={()=>select(a.filter===filter?"":a.filter!)}>{content}</button>:<div key={a.name} className={"summary s"+i}>{content}</div>
 })}</section>
}
function WorkerList({rows}:{rows:Wage[]}){
 const workers=byWorker(rows);
 if(!workers.length)return null;
 return <section className="panel worker-totals"><h2>Wages by worker</h2><div>{workers.map(w=><div key={key(w.name)} className="worker">
  <span><b>{w.name}</b><small>{num(w.pieces)} pieces · {w.count} {w.count===1?"entry":"entries"}</small></span><strong>{money(w.paise)}</strong>
 </div>)}</div></section>
}
function Line({row,today,busy,open,saveStage,area,upload,label}:{label?:string,upload?:Work,row:Row,today:string,busy:boolean,open:(d:Dialog)=>void,saveStage:(o:Order)=>void,area:Area}){
 if(row.kind==="Work"||row.kind==="Workers")return null;
 const labels=heading[row.kind];
 const cell=(i:number,content:ReactNode,cls="")=><td className={"c"+i+" "+cls} data-label={labels[i]}>{content}</td>;
 let cells:ReactNode;
 let overdue=false;
 if(row.kind==="Orders"){
  overdue=late(row,today);
  const days=Math.round((+asDate(today)-+asDate(row.due))/86400000);
  cells=<>{cell(1,num(row.pieces),"pieces")}
  {cell(2,<div className={"due"+(overdue?" red":"")}><span>{date(row.due)}</span>
   {overdue?<span className="late"><AlertCircle size={14}/>{days} {days===1?"day":"days"} late</span>:row.due===today&&row.stage!=="Delivered"?<span className="due-today">Today</span>:null}</div>,"due-cell")}
  {cell(3,area==="orders"?(row.stage==="Cutting"?
   <button className="send-cut" disabled={busy} onClick={()=>open({type:"step",row,target:"Stitching"})}><Scissors size={15}/>Cutting <span>Send to stitching</span></button>:
   <span className={"stage static "+row.stage}><Step s={row.stage}/>{row.stage}</span>):<Picker cls={"stage "+row.stage} label={"Stage for "+row.name} options={stages} value={row.stage} disabled={busy} icon={<Step s={row.stage}/>} onChange={s=>saveStage({...row,stage:s as Order["stage"]})}/>,"stage-cell")}</>;
 }else if(row.kind==="Fabric"){
  const m=fabric(row);cells=<>{cell(1,num(row.pieces))}{cell(2,num(row.per)+" m")}{cell(3,<>{num(m.extra)} m <span className="muted">({num(row.waste)}%)</span></>)}{cell(4,<b className="teal">{num(m.total)} m</b>)}</>;
 }else if(row.kind==="Wages"){
  cells=<>{cell(1,date(row.date))}{cell(2,num(row.pieces))}{cell(3,money(Math.round(row.rate*100)))}{cell(4,<b className="teal">{money(pay(row))}</b>)}</>
 }else{
  overdue=low(row);
  cells=<>{cell(1,<b className={overdue?"red":""}>{num(row.qty)} {row.unit}</b>)}{cell(2,num(row.minimum)+" "+row.unit)}
  {cell(3,overdue?<span className="flag red"><AlertTriangle size={16}/>Low stock</span>:<span className="flag teal"><CheckCircle2 size={16}/>In stock</span>)}
  {cell(4,<div className="quick"><button aria-label={"Use "+row.name} title="Use stock" disabled={busy||!row.qty} onClick={()=>open({type:"adjust",row,positive:false})}><Minus size={19}/></button>
   <button aria-label={"Add "+row.name} title="Add stock" disabled={busy} onClick={()=>open({type:"adjust",row,positive:true})}><Plus size={19}/></button></div>)}</>
 }
 return <tr className={overdue?"warn":""}>
  <td className="identity"><div className="item">{row.kind==="Orders"?<Cloth type={row.garment}/>:row.kind==="Fabric"?<i><Roll/></i>:row.kind==="Stock"?<i>{row.category==="Fabric"?<Roll/>:<Package size={22}/>}</i>:<i className="initial">{row.name.charAt(0).toUpperCase()}</i>}
   <div>{row.kind==="Orders"?<button className="detail-link" aria-label={"View "+row.name} onClick={()=>open({type:"detail",row})}>{row.name}</button>:<b>{label||row.name}</b>}{row.kind==="Orders"&&row.buyer&&<small>{row.buyer}</small>}{row.kind==="Wages"&&row.source&&<><small>{row.source.task}</small>{!wageMatches(row,upload)&&<small className="red">{upload?"Review wage":"Upload deleted"}</small>}</>}{row.kind==="Stock"&&<small>{row.category}</small>}</div>
  </div></td>
  {cells}
  <td className="actions"><div>{row.kind==="Orders"&&<button className="icon garment-detail" title="View model" aria-label={"Model for "+row.name} onClick={()=>open({type:"detail",row})}><ModelIcon size={19}/></button>}<button className="icon" title="Edit" disabled={busy||!!(row.kind==="Wages"&&row.source&&!upload)} aria-label={"Edit "+row.name} onClick={()=>row.kind==="Wages"&&row.source&&upload?open({type:"rate",work:upload,wage:row}):open({type:"edit",row})}><Pencil size={18}/></button>
   <button className="icon remove" title="Delete" disabled={busy} aria-label={"Delete "+row.name} onClick={()=>open({type:"delete",row})}><Trash2 size={19}/></button></div></td>
 </tr>
}
export default function Workspace({initial,day,area,isOwner,actor,role}:{initial:Book,day:string,area:Area,isOwner:boolean,actor:string,role:Area}){
 const [book,setBook]=useState(initial),[today,setToday]=useState(day),[tab,setTab]=useState<Tab>("Orders");
 const [overview,setOverview]=useState(area==="owner"),[uploads,setUploads]=useState(false);
 const [period,setPeriod]=useState<Period>("Daily"),[anchor,setAnchor]=useState(day);
 const [query,search]=useState(""),[filter,filterBy]=useState(""),[sort,sortBy]=useState("");
 const [dialog,open]=useState<Dialog|null>(null),[busy,setBusy]=useState(false),[message,show]=useState(""),[error,fail]=useState(""),[offline,setOffline]=useState(false);
 const [limit,showRows]=useState(25),[refreshing,spinning]=useState(false);
 const lock=useRef(false),version=useRef(book.revision),modal=useRef(false);
 const channel=useRef<BroadcastChannel|null>(null);
 const {name,add}=labels[tab],api="/api/book?area="+area;
 const station=area==="stitching"||area==="packing";
 function reset(){search("");filterBy("");sortBy("");showRows(25)}
 function navigate(t:Tab,selected=""){
  if(busy)return;reset();setOverview(false);setUploads(false);setTab(t);filterBy(selected);window.scrollTo({top:0,behavior:"instant"})
 }
 function viewUploads(){
  if(area!=="owner"||busy)return;
  if(overview){setPeriod("Daily");setAnchor(today)}
  navigate("Wages");setUploads(true);
 }
 function jump(t:Tab,selected=""){if(t==="Wages"){setPeriod("Daily");setAnchor(today)}navigate(t,selected)}
 function close(){fail("");open(null)}
 function clear(){reset();setAnchor(today);if(tab==="Wages")setPeriod("All time")}
 function select(s:string){filterBy(s);search("");showRows(25)}
 useEffect(()=>{
  if(!message)return;
  const t=setTimeout(()=>show(""),3100);return ()=>clearTimeout(t)
 },[message]);
 function accept(data:Book){
  if(data.revision<version.current)return;
  version.current=data.revision;setBook(data);setOffline(false);
 }
 async function refresh(manual=false){
  if((document.hidden&&!manual)||lock.current||modal.current)return;
  if(manual)spinning(true);
  try{
   const resp=await fetch(manual?api:api+"&revision="+version.current,{cache:"no-store"});
   if(resp.status===403){window.location.reload();return}
   if(!resp.ok)throw Error();
   const data=await resp.json() as Book&{unchanged?:boolean};
   if(lock.current||modal.current)return;
   if(!data.unchanged)accept(data);
   setOffline(false);
   if(manual){show(data.unchanged?"Already up to date":"Records updated");fail("")}
   const d=nowDay();if(today!==d){setToday(d);if(anchor===today)setAnchor(d)}
  }catch{setOffline(true)}finally{if(manual)spinning(false)}
 }
 useEffect(()=>{
  modal.current=!!dialog;
  if(dialog)return;
  const run=()=>void refresh();
  const t=setInterval(run,10000);
  document.addEventListener("visibilitychange",run);window.addEventListener("focus",run);window.addEventListener("online",run);
  if(typeof BroadcastChannel!=="undefined"){channel.current=new BroadcastChannel("stitchbook");channel.current.onmessage=run}
  run();
  return ()=>{channel.current?.close();channel.current=null;clearInterval(t);document.removeEventListener("visibilitychange",run);window.removeEventListener("focus",run);window.removeEventListener("online",run)};
 },[dialog,anchor,today,area]);
 async function commit(change:Change,notice:string,after?:()=>void){
  if(lock.current)return;
  lock.current=true;setBusy(true);fail("");show("");
  try{
   const send=(revision:number)=>fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision,change})});
   let base=book;
   let resp=await send(base.revision);
   for(let attempt=0;resp.status===409;attempt++){
    const latest=await fetch(api,{cache:"no-store"});
    if(latest.status===403){window.location.reload();return}
    if(!latest.ok)throw Error();
    const current=await latest.json() as Book;
    if(!canRetry(base,current,change)){accept(current);close();break}
    if(attempt>=2){accept(current);fail("The team is updating records. Please save again.");return}
    base=current;
    resp=await send(base.revision);
   }
   if(resp.status===403){window.location.reload();return}
   const result=await resp.json() as Book&{error?:string};
   if(!resp.ok){
    fail(result.error||"Could not save. Check your connection and try again.");return;
   }
   if(result.revision!==base.revision+1)throw Error();
   accept(result);close();after?.();show(notice);
   try{const bc=new BroadcastChannel("stitchbook");bc.postMessage("refresh");bc.close()}catch{}
  }catch{fail("Save could not be confirmed. Check your connection and try again.")}
  finally{lock.current=false;setBusy(false)}
 }
 function save(row:Row){
  const changed=dialog?.type==="edit"&&dialog.row;
  void commit({type:"save",row},changed?"Changes saved":({Orders:"Order saved",Fabric:"Calculation saved",Wages:"Wages saved",Stock:"Item saved"})[tab],()=>{
   reset();if(row.kind==="Wages")setAnchor(row.date);
  })
 }
 function saveWork(row:Work,done?:()=>void){
  const message=dialog?.type==="work"?"Work updated":"Saved "+num(row.pieces)+" pcs · "+row.workType;
  void commit({type:"save",row},message,()=>{setAnchor(row.date);setPeriod("Daily");done?.()});
 }
 function step(o:Order,stage:Stage){void commit({type:"step",id:o.id,stage},o.name+" · "+stage)}
 function advance(o:Order,target:Stage){open({type:"step",row:o,target})}
 const [start,end]=range(anchor,period);
 const workMap=new Map(book.entries.filter(r=>r.kind==="Work").map(w=>[w.id,w]));
 const label=payrollLabels(tab==="Wages"?book.entries:[]);
 const all=book.entries.filter(r=>r.kind===tab),s=key(query);
 const matches=all.filter(r=>{
  if(r.kind==="Wages"&&(r.date<start||r.date>end))return false;
  if(r.kind==="Orders"){
   if(station&&!filter&&r.stage==="Delivered")return false;
   return filterOrders(r,filter,today)&&matchesOrder(r,query);
  }
  if(r.kind==="Stock"&&!filterStock(r,filter))return false;
  return !s||key([r.kind==="Wages"?label(r):r.name,r.kind==="Stock"?r.category+" "+r.unit:r.kind==="Wages"?r.source?.task:""].join(" ")).includes(s)
 });
 const visible=sorted(matches,sort||sorts[tab][0]);
 const displayRows=tab==="Wages"?visible.map(r=>r.kind==="Wages"?{...r,name:label(r)}:r):visible;
 function exportRows(){download(csv(tab,displayRows),"text/csv;charset=utf-8","Stitchbook-"+area+"-"+tab+"-"+today+".csv");show("CSV download started.")}
 const opts=tab==="Orders"?allStages:stockFilters;
 const modalTitle=dialog?.type==="rate"?dialog.wage?"Update wage":"Set wage":dialog?.type==="work"?"Edit work":dialog?.type==="edit"?dialog.row?"Edit "+name:add:dialog?.type==="delete"?(dialog.row.kind==="Work"?"Delete work entry?":"Delete "+name+"?"):dialog?.type==="adjust"?"Update stock":dialog?.type==="clear"?"Clear sample data?":dialog?.type==="team"?"Team access":dialog?.type==="detail"?"Order details":dialog?.type==="step"?"Update stage":"Backup & export";
 const basic={close,busy};
 return <div className={"app-shell "+area}>
 <Header {...{area,isOwner,role,actor,tab,navigate,overview}} home={()=>{reset();setUploads(false);setOverview(true);setTab("Orders")}} backup={()=>!busy&&open({type:"backup"})}/>
 <main className="wrap">
  <div className="topline">
   <div className="title"><h1>{area==="employees"?"Daily work":uploads?"Employee work":overview?"Owner dashboard":station?titles[area]:tab}</h1>
    {book.samples&&(area==="owner"?<button className="sample" aria-label="Clear sample data" disabled={busy} onClick={()=>open({type:"clear"})}>Sample data<X size={15}/></button>:<span className="sample">Sample data</span>)}
   </div>
   <div className="top-actions">
    <span className="calendar"><CalendarDays size={18}/>{date(today,"full")}</span>
    <Sync busy={refreshing||busy} offline={offline} refresh={()=>void refresh(true)}/>
    {uploads?<button className="primary" onClick={()=>navigate("Wages")}><Wallet size={19}/>Wages</button>:
     overview?<button className="primary" onClick={viewUploads}><Shirt size={19}/>Employee work</button>:
     !station&&area!=="employees"&&<button className="primary" disabled={busy} onClick={()=>open({type:"edit"})}><Plus size={21}/>{add}</button>}
   </div>
  </div>
  {!dialog&&error&&<div className="error" role="alert">{error}<button className="icon" onClick={()=>fail("")} aria-label="Dismiss"><X size={16}/></button></div>}
  {offline&&<div className="error" role="alert">Could not refresh records. Check your connection.</div>}
  {area==="employees"?<DailyWork {...{book,today,actor,isOwner,busy,period,anchor,setPeriod,setAnchor}} save={saveWork} edit={row=>open({type:"work",row})} remove={row=>open({type:"delete",row})}/>:
  uploads&&area==="owner"?<OwnerWork {...{book,today,period,anchor,setPeriod,setAnchor}} choose={selection=>open({type:"rate",...selection})}/>:
  station?<Queue area={area} rows={all as Order[]} day={today} inspect={row=>open({type:"detail",row})} download={exportRows} {...{filter,select,advance,query,search,busy}}/>:
  <>
  {tab==="Wages"&&<PeriodSelector {...{today,period,anchor,setPeriod,setAnchor}}/>}
  <Totals tab={tab} rows={tab==="Wages"||tab==="Fabric"?displayRows:all} today={today} filter={filter} select={overview?(v=>jump("Orders",v)):select}/>
  {overview?<>
   <div className="people-links">
    <button className="panel" onClick={()=>open({type:"workers"})}><i><Users size={22}/></i><span>Worker details<small>Contacts, rates and wages</small></span></button>
    <button className="panel" onClick={()=>open({type:"team"})}><i><UsersRound size={22}/></i><span>Employee details<small>Profiles and team access</small></span></button>
   </div>
   <Overview book={book} day={today} jump={jump} viewUploads={viewUploads}/>
  </>:<>
  {tab==="Wages"&&<><button className="secondary work-inbox" onClick={viewUploads}><Shirt size={19}/>Employee work</button><WorkerList rows={displayRows as Wage[]}/></>}
  <section className="panel records" aria-label={tab+" list"}>
   <div className="toolbar">
    <div className="search"><Search size={20}/><input value={query} placeholder={labels[tab].search} aria-label={labels[tab].search} onChange={e=>{search(e.target.value);showRows(25)}}/>
    {query&&<button className="icon" aria-label="Clear search" onClick={()=>search("")}><X size={17}/></button>}</div>
    <div className="controls">
     {(tab==="Orders"||tab==="Stock")&&<Picker label={tab==="Orders"?"Filter by stage":"Filter stock"} cls={filter?"filtered":""} onChange={s=>{filterBy(s===opts[0]?"":s);showRows(25)}} icon={<ListFilter size={18}/>} options={opts} value={filter||opts[0]}/>}
     <Picker label={"Sort "+tab} onChange={s=>{sortBy(s);showRows(25)}} options={sorts[tab]} value={sort||sorts[tab][0]} icon={<ArrowDownWideNarrow size={18}/>}/>
    </div>
   </div>
   {visible.length?<><table className={tab}><thead><tr>{heading[tab].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{visible.slice(0,limit).map(row=><Line key={row.id} label={row.kind==="Wages"?label(row):undefined} upload={row.kind==="Wages"&&row.source?workMap.get(row.source.id):undefined} {...{area,row,busy,open,today}} saveStage={r=>step(r,r.stage)}/>)}</tbody>
   </table>
   <div className="foot"><span>Showing {Math.min(visible.length,limit)} of {visible.length} {tab==="Orders"?"orders":tab==="Stock"?"items":tab==="Fabric"?"calculations":"entries"}</span>
    {visible.length>limit&&<button className="secondary" onClick={()=>showRows(n=>n+25)}>Show more</button>}
    {area==="orders"&&<button className="export-csv" onClick={exportRows}><Download size={16}/>Export CSV</button>}
   </div></>:<div className="empty">
    {all.length?<FileQuestion size={34}/>:<PackageOpen size={38}/>}
    <h2>{all.length?"No matching entries":({Orders:"No orders yet",Fabric:"No calculations yet",Wages:"No wages recorded",Stock:"No items yet"})[tab]}</h2>
    <button className="secondary" onClick={()=>all.length?clear():open({type:"edit"})}>{all.length?"Clear filters":add}</button>
   </div>}
  </section>
  </>}
  </>}
 </main>
 {dialog?.type==="team"?<Team close={close}/>:dialog?.type==="workers"?<Workers {...{book,busy,error,close}} save={row=>void commit({type:"save",row},"Worker details saved")} remove={row=>void commit({type:"delete",id:row.id},"Worker details deleted")}/>:dialog&&<Modal key={dialog.type} title={modalTitle} error={error} {...basic}>
  {dialog.type==="rate"?<UploadWage {...basic} book={book} work={dialog.work} wage={dialog.wage} save={row=>void commit({type:"save",row},dialog.wage?"Wage updated":"Saved to Wages")}/>:
   dialog.type==="work"?<WorkForm row={dialog.row} save={saveWork} {...{busy,today,isOwner,actor,close}}/>:
   dialog.type==="edit"?<Editor tab={tab} book={book} edit={dialog.row} today={today} save={save} full={area==="owner"} {...basic}/>:
   dialog.type==="adjust"?<Adjust row={dialog.row} positive={dialog.positive} save={row=>void commit({type:"save",row},"Stock updated")} {...basic}/>:
   dialog.type==="backup"?<Backup book={book} visible={visible} tab={tab} today={today} restore={data=>void commit({type:"replace",data},"Backup restored",clear)} {...basic}/>:
   dialog.type==="detail"?<OrderDetail row={dialog.row} day={today} area={area} busy={busy} go={s=>advance(dialog.row,s)} edit={()=>open({type:"edit",row:dialog.row})}/>:
   dialog.type==="step"?<ConfirmStep row={dialog.row} target={dialog.target} submit={()=>step(dialog.row,dialog.target)} {...basic}/>:
   dialog.type==="delete"?<Confirm row={dialog.row} confirm={()=>void commit({type:"delete",id:dialog.row.id},"Entry deleted")} {...basic}/>:
   <Confirm confirm={()=>void commit({type:"replace",data:{entries:[],samples:false}},"Sample data cleared",reset)} {...basic}/>}
 </Modal>}
 {!dialog&&(message||busy)&&<div role="status" className="toast">{busy?<><LoaderCircle size={18} className="spin"/>Saving…</>:<><CheckCircle2 size={19}/>{message}</>}</div>}
 </div>
}
