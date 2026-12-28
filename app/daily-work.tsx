import {useState,useEffect,type FormEvent} from "react";
import {CalendarCheck,Check,CheckCircle2,Download,History,ListFilter,LoaderCircle,Minus,Pencil,Plus,Search,Shirt,Trash2,X} from "lucide-react";
import {Picker,download} from "./forms";
import {PeriodSelector} from "./period";
import {csv,date,num,workLabel,filterWork,workQuantity,workTotals,workTypes,validDate,type Book,type Period,type Work,type WorkType} from "./model";

type FormProps={
 actor:string,isOwner:boolean,today:string,busy:boolean,
 save:(entry:Work,after?:()=>void)=>void,
 row?:Work,close?:()=>void,samples?:boolean
};

function WorkIcon({type}:{type:WorkType}){
 const palette={
  Body:["#ce7540","#ffdbaf"],"Full Body":["#3866a1","#c3dafa"],
  "Collar+Cuff":["#7958a7","#e2d3fb"],Pant:["#315582","#85afe2"],
  "Ladies Dress":["#ae466c","#ffcad9"],Other:["#18746b","#b3e5d9"]
 }[type];
 return <svg viewBox="0 0 52 48" width="52" height="48" fill={palette[1]} stroke={palette[0]} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
  {type==="Other"&&<>
   <g transform="rotate(-13 26 24)">
    <rect x="15" y="9" width="23" height="30" rx="3"/>
    <rect x="11" y="6" width="31" height="6" rx="3" fill="#fff"/>
    <rect x="11" y="36" width="31" height="6" rx="3" fill="#fff"/>
    <path d="M16 18l20-4M16 24l20-4M16 30l20-4M21 34l15-3M16 29q-9 1-8 9t-5 6" strokeWidth="1.6" fill="none"/>
   </g>
  </>}
  {type==="Body"&&<>
   <path d="M12 8 21 4q5 8 10 0l9 4q-4 10 1 15l-1 19q-14 4-28 0l-1-19q5-5 1-15Z"/>
   <path d="m21 4 5 10 5-10M26 14v30M15 23v16m22-16v16" fill="none" strokeDasharray="2 3"/>
   <path d="M30 19h6v6l-3 2-3-2Z" fill="white" strokeWidth="1.2"/>
  </>}
  {type==="Full Body"&&<>
   <path d="m19 6-8 3L3 34l7 3 5-14-1 18q12 4 24 0l-1-18 5 14 7-3-8-25-8-3-3-3h-8Z"/>
   <path d="m18 6 3 8 5-4 5 4 3-8-4-3-4 7-4-7ZM3 34l-1 4 7 3 1-4ZM49 34l1 4-7 3-1-4Z" fill="#fff"/>
   <path d="M26 10v33m4-24h5v5l-2 1-3-1Z" fill="none"/>
  </>}
  {type==="Collar+Cuff"&&<>
   <path d="M7 10Q25-1 45 10l3 12-22 7-22-7Z"/>
   <path d="M7 10q18 12 38 0l-8 16-11-7-11 7Z" fill="white"/>
   <path d="m10 33 16-3 2 10-16 3zM28 31l15 3-2 10-15-3Z"/>
   <circle cx="16" cy="37" r="1.1" fill="white"/><circle cx="37" cy="38" r="1.1" fill="white"/>
  </>}
  {type==="Pant"&&<>
   <path d="M14 4h24l3 39-11 1-4-26-4 26-11-1Z"/>
   <path d="M14 9h24M14 16q6-2 6-7m12 0q1 5 6 7M26 9v9m-14 21 10 1m8 0 10-1" fill="none"/>
   <path d="M19 5v5M33 5v5" strokeWidth="2.7"/>
  </>}
  {type==="Ladies Dress"&&<>
   <path d="M20 4q6 8 12 0l9 5-3 8-5-3-2 6q7 9 12 20-17 8-34 0 6-13 12-20l-2-6-5 3-3-8Z"/>
   <path d="M21 18h10v4H21z" fill="white"/>
   <path d="m24 24-5 16m9-16 5 16M26 9v8" fill="none" strokeWidth="1.35"/>
  </>}
 </svg>
}

export function WorkForm({actor,isOwner,today,busy,save,row,close,samples}:FormProps){
 const [other,setOther]=useState(row?.other||"");
 const [workDate,setWorkDate]=useState(row?.date||today);
 const [choice,choose]=useState<WorkType|undefined>(row?.workType);
 const [quantity,setQuantity]=useState(row?String(row.pieces):"");
 const [error,fail]=useState("");
 useEffect(()=>{if(!row&&!quantity&&!choice)setWorkDate(today)},[today]);
 function submit(e:FormEvent){
  e.preventDefault();
  if(busy)return;
  if(!validDate(workDate)||workDate>today)return fail("Choose today or an earlier date.");
  if(!choice)return fail("Choose what you stitched.");
  const pieces=Number(quantity);
  if(!Number.isInteger(pieces)||pieces<1||pieces>9999999)return fail("Enter a whole number from 1 to 99,99,999.");
  fail("");
  save({id:row?.id||crypto.randomUUID(),kind:"Work",workType:choice,...(choice==="Other"&&other.trim()?{other:other.trim()}:{}),pieces,name:row?.name||actor,date:workDate},
    ()=>{if(!row){choose(undefined);setOther("");setQuantity("")}});
 }
 const changeQty=(amount:number)=>{fail("");setQuantity(String(Math.max(1,Math.min(9999999,Math.floor(+quantity||0)+amount))))};
 return <form className={"work-form"+(row?" work-edit":"")} onSubmit={submit} onChange={()=>fail("")}>
  <div className="fields">
   <label>Work date<input disabled={busy} type="date" required min="1000-01-01" max={today} value={workDate} onChange={e=>setWorkDate(e.target.value)}/></label>
   <fieldset className="work-types" disabled={busy}>
    <legend>{isOwner?"What was stitched?":"What did you stitch?"}</legend>
    <div>{workTypes.map(t=><button className="work-choice" key={t} type="button" aria-pressed={choice===t} onClick={()=>{fail("");choose(t)}}>
     <WorkIcon type={t}/><span>{t}</span>{choice===t&&<CheckCircle2 size={18} className="chosen"/>}
    </button>)}</div>
   </fieldset>
   {choice==="Other"&&<label>Other work (optional)<input type="text" maxLength={80} disabled={busy} value={other} placeholder="e.g. Pocket or buttonhole" onChange={e=>setOther(e.target.value)}/></label>}
   <div className="work-qty">
    <label htmlFor={row?"edit-quantity":"work-quantity"}>Quantity (pieces)</label>
    <div>
     <button disabled={busy||!quantity||+quantity<=1} type="button" aria-label="Decrease quantity" onClick={()=>changeQty(-1)}><Minus size={22}/></button>
     <input disabled={busy} id={row?"edit-quantity":"work-quantity"} type="number" inputMode="numeric" min="1" step="1" max="9999999" placeholder="Enter quantity" required value={quantity} onChange={e=>setQuantity(e.target.value)}/>
     <button disabled={busy||+quantity>=9999999} type="button" aria-label="Increase quantity" onClick={()=>changeQty(1)}><Plus size={22}/></button>
    </div>
   </div>
   {samples&&<p className="hint">Saving your first entry clears the sample data in all apps.</p>}
   {error&&<div role="alert" className="error">{error}</div>}
   <div className="work-submit">
    {row&&<button type="button" className="secondary" disabled={busy} onClick={close}>Cancel</button>}
    <button className="primary" type="submit" disabled={busy}>{busy?<LoaderCircle size={19} className="spin"/>:<Check size={21}/>}{busy?"Saving…":row?"Save changes":"Save work"}</button>
   </div>
  </div>
 </form>;
}

type DailyProps=FormProps&{
 book:Book,period:Period,anchor:string,setPeriod:(p:Period)=>void,setAnchor:(d:string)=>void,
 edit:(entry:Work)=>void,remove:(entry:Work)=>void
};
const piecesLabel=(n:number)=>num(n)+(n===1?" piece":" pieces");
export function DailyWork({book,today,actor,isOwner,busy,period,anchor,setPeriod,setAnchor,edit,remove,save}:DailyProps){
 const [query,search]=useState(""),[type,filter]=useState(""),[limit,showMore]=useState(20);
 const [report,view]=useState(false);
 const rows=book.entries.filter(e=>e.kind==="Work");
 const visible=filterWork(rows,period,anchor,query,type);
 const groups=workTotals(visible);
 const todayCount=workQuantity(rows.filter(e=>e.date===today));
 useEffect(()=>showMore(20),[period,anchor,query,type]);
 const reset=()=>{search("");filter("");view(false);showMore(20)};
 const clear=()=>{reset();setPeriod("All time");setAnchor(today)};
 const saveNew:FormProps["save"]=(row,after)=>save(row,()=>{reset();after?.()});
 function exportWork(){download(csv("Work",visible),"text/csv;charset=utf-8","Stitchbook-work-"+(period==="All time"?"all":anchor)+"-"+period+".csv")}
 const total=workQuantity(visible);
 return <div className="daily-grid">
  <section className="panel work-entry">
   <div className="daily-head"><h2><Shirt size={21}/>Add work</h2><span>Today <b>{piecesLabel(todayCount)}</b></span></div>
   <WorkForm {...{actor,isOwner,today,busy}} save={saveNew} samples={book.samples}/>
  </section>
  <section className="panel work-history">
   <div className="daily-head"><h2><History size={21}/>{isOwner?"Employee records":"My records"}</h2>
    <button className="export-csv" onClick={exportWork} disabled={!visible.length}><Download size={17}/>Export CSV</button>
   </div>
   <div className="work-filters">
    <PeriodSelector {...{today,period,anchor,setPeriod,setAnchor}}/>
    <div className="work-search">
     <div className="search"><Search size={18}/><input type="text" placeholder={isOwner?"Search records":"Search my work"} aria-label="Search work" value={query} onChange={e=>search(e.target.value)}/>{query&&<button className="icon" aria-label="Clear search" onClick={()=>search("")}><X size={16}/></button>}</div>
     <Picker label="Filter work type" value={type||"All types"} options={["All types",...workTypes]} icon={<ListFilter size={17}/>} onChange={s=>filter(s==="All types"?"":s)}/>
    </div>
   </div>
   <div className="work-summary">
    <div><span>{query||type?"Filtered":period==="All time"?"All time":period} total</span><strong>{piecesLabel(total)}</strong></div>
    <div className="switch">
     <button aria-pressed={!report} onClick={()=>view(false)}>Entries</button>
     <button aria-pressed={report} onClick={()=>view(true)}>{isOwner?"By employee":"By type"}</button>
    </div>
   </div>
   {!visible.length?<div className="work-empty">
    <CalendarCheck size={33}/><h3>{rows.length?"No matching entries":"No work saved yet"}</h3>
    {rows.length?<button className="secondary" onClick={clear}>Show all work</button>:<p className="hint">Choose a work type and enter the quantity to get started.</p>}
   </div>:report?<div aria-label="Work totals">
    {groups.map(g=><div key={g.id} className="work-group">
     {isOwner&&<div><b>{g.name}{g.manual&&<small>Owner entry</small>}</b><strong>{piecesLabel(g.pieces)}</strong></div>}
     {workTypes.map(t=>g.types.has(t)&&<div key={t}><span><WorkIcon type={t}/>{t}</span><b>{piecesLabel(g.types.get(t)!)}</b></div>)}
    </div>)}
   </div>:<>
    <ul className="work-list">
     {visible.slice(0,limit).map(row=>{
      const description=row.name+" · "+workLabel(row)+" · "+row.pieces+" pcs · "+date(row.date);
      return <li key={row.id}>
       <WorkIcon type={row.workType}/>
       <div className="work-description"><b>{isOwner?row.name:workLabel(row)}</b>
        <span>{isOwner?workLabel(row)+" · ":""}{date(row.date)}</span>
        {isOwner&&!row.workerId&&<small>Owner entry</small>}
       </div>
       <strong>{num(row.pieces)} <span>pcs</span></strong>
       <div className="work-actions">
        <button disabled={busy} aria-label={"Edit "+description} className="icon" title="Edit work" onClick={()=>edit(row)}><Pencil size={18}/></button>
        <button disabled={busy} aria-label={"Delete "+description} className="icon remove" title="Delete work" onClick={()=>remove(row)}><Trash2 size={18}/></button>
       </div>
      </li>
     })}
    </ul>
    {visible.length>limit&&<button className="secondary more" onClick={()=>showMore(n=>n+20)}>Show more</button>}
   </>}
  </section>
 </div>
}
