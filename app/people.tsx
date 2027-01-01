"use client";
import {useState,type FormEvent} from "react";
import {Check,Download,Pencil,Plus,Search,Trash2,UsersRound} from "lucide-react";
import {Modal,download} from "./forms";
import {blankContact,csvTable,date,key,money,num,rowSchema,workerDirectory,type Book,type Contact,type Worker,type WorkerSummary} from "./model";

export function ContactFields({contact,set,busy,requirePhone=false}:{contact:Contact,set:(v:Contact)=>void,busy:boolean,requirePhone?:boolean}){
 return <>
  <label>{requirePhone?"Employee phone":"Contact phone"}<input type="tel" required={requirePhone} placeholder={requirePhone?"Employee’s phone number":"Phone number (optional)"} maxLength={32} autoComplete="off" value={contact.phone} disabled={busy} onChange={e=>set({...contact,phone:e.target.value})}/></label>
  <div className="pair">
   <label>Job or section<input type="text" placeholder="e.g. Tailor" maxLength={80} value={contact.job} disabled={busy} onChange={e=>set({...contact,job:e.target.value})}/></label>
   <label>Joining date<input type="date" min="1000-01-01" max="9999-12-31" value={contact.joined} disabled={busy} onChange={e=>set({...contact,joined:e.target.value})}/></label>
  </div>
 </>;
}
export function ContactLine({item}:{item:Contact}){
 return <div className="contact-line">
  {item.phone&&<a href={"tel:"+item.phone.replace(/[^0-9+]/g,"")}>{item.phone}</a>}
  {item.job&&<span>{item.job}</span>}
  {item.joined&&<span>Joined {date(item.joined)}</span>}
 </div>;
}
type Props={book:Book,busy:boolean,error:string,close:()=>void,save:(v:Worker)=>void,remove:(v:Worker)=>void};
export function Workers({book,busy,close,error,save,remove}:Props){
 const list=workerDirectory(book);
 const [view,change]=useState<"list"|"edit"|"remove">("list");
 const [selected,select]=useState<WorkerSummary|null>(null),[query,search]=useState("");
 const [name,setName]=useState(""),[rate,setRate]=useState(""),[contact,set]=useState<Contact>(blankContact),[problem,warn]=useState("");
 const visible=list.filter(w=>key([w.name,w.profile?.phone,w.profile?.job].join(" ")).includes(key(query)));
 function edit(w:WorkerSummary|null){
  select(w);setName(w?.name||"");setRate(w?.profile?.rate?.toString()||"");
  set(w?.profile?{phone:w.profile.phone,job:w.profile.job,joined:w.profile.joined}:blankContact);
  warn("");change("edit");
 }
 function submit(e:FormEvent){
  e.preventDefault();
  if(busy)return;
  if(list.some(w=>key(w.name)===key(name)&&key(selected?.name||"")!==key(w.name)))return warn("This worker is already listed. Edit their details instead.");
  const parsed=rowSchema.safeParse({id:selected?.profile?.id||crypto.randomUUID(),kind:"Workers",name,...contact,rate:rate?Number(rate):undefined});
  if(!parsed.success||parsed.data.kind!=="Workers")return warn("Check the name, phone number, date and rate.");
  save(parsed.data);
 }
 function exportList(){
  download(csvTable([["Worker","Phone","Job","Joined","Rate per piece","Pieces","Wages (₹)","Last entry"],
   ...visible.map(w=>[w.name,w.profile?.phone||"",w.profile?.job||"",w.profile?.joined||"",w.profile?.rate||"",w.pieces,(w.paise/100).toFixed(2),w.last])]),
   "text/csv;charset=utf-8","Stitchbook-workers.csv");
 }
 return <Modal key={view} title={view==="list"?"Worker details":view==="remove"?"Delete worker details?":selected?"Edit worker details":"Add worker"} {...{close,busy}} error={error||problem}>
  {view==="list"?<div className="fields staff">
   <div className="team-toolbar">
    <h3>Workers ({list.length})</h3><button className="primary" onClick={()=>edit(null)}><Plus size={18}/>Add worker</button>
   </div>
   <p className="hint">Includes everyone listed in Wages. Totals cover all dates.</p>
   {list.length>0&&<label className="member-search"><Search size={18}/><input type="search" aria-label="Search workers" value={query} onChange={e=>search(e.target.value)} placeholder="Search name, job or phone"/></label>}
   {!visible.length?<div className="team-empty"><UsersRound size={32}/><b>{list.length?"No matching workers":"No workers yet"}</b>
    {list.length?<button className="secondary" onClick={()=>search("")}>Clear search</button>:<p className="hint">Add a worker or record a wage to get started.</p>}</div>:<>
    <button className="export-csv people-export" onClick={exportList}><Download size={17}/>Export CSV</button>
    <ul className="team-list">{visible.map(w=><li key={key(w.name)}>
     <div className="member">
      <span aria-hidden>{Array.from(w.name)[0]?.toLocaleUpperCase()}</span>
      <div><b>{w.name}</b>
       {w.profile?<ContactLine item={w.profile}/>:<small>From wage records</small>}
       <small>{w.profile?.rate?money(Math.round(w.profile.rate*100))+" per piece":""}{w.profile?.rate&&w.last?" · ":""}{w.last?"Last entry "+date(w.last):""}</small>
      </div>
     </div>
     <div className="member-tally"><span>Pieces <b>{num(w.pieces)}</b></span><span>Total wages <b>{money(w.paise)}</b></span></div>
     <div className="member-actions">
      <button className="secondary" aria-label={"Edit details for "+w.name} onClick={()=>edit(w)}><Pencil size={16}/>{w.profile?"Edit details":"Add details"}</button>
      {w.profile&&<button className="delete-link" aria-label={"Delete details for "+w.name} onClick={()=>{select(w);change("remove")}}><Trash2 size={17}/>Delete details</button>}
     </div>
    </li>)}</ul>
   </>}
  </div>:view==="edit"?<form className="fields staff" onSubmit={submit} onChange={()=>warn("")}>
   <label>Worker name<input required value={name} readOnly={!!selected?.count} disabled={busy} maxLength={100} onChange={e=>setName(e.target.value)} placeholder="Full name"/></label>
   {!!selected?.count&&<p className="hint">This name comes from Wages. It keeps the worker’s entries together.</p>}
   <ContactFields {...{contact,set,busy}}/>
   <label>Usual rate per piece (₹)<input type="number" inputMode="decimal" min=".01" max="999999" step=".01" value={rate} disabled={busy} placeholder="Optional" onChange={e=>setRate(e.target.value)}/></label>
   {book.samples&&<p className="hint">Saving your first entry clears sample data from all apps.</p>}
   <div className="buttons plain">
    <button type="button" className="secondary" disabled={busy} onClick={()=>{warn("");change("list")}}>Cancel</button>
    <button className="primary" disabled={busy}><Check size={18}/>{busy?"Saving…":"Save details"}</button>
   </div>
  </form>:selected?.profile&&<div className="fields">
   <p>Delete the saved details for <b>{selected.name}</b>? This can’t be undone.</p>
   <p className="hint">Wage records stay on file. Workers with wages still appear in the list.</p>
   <div className="buttons plain"><button className="secondary" disabled={busy} onClick={()=>change("list")}>Cancel</button>
    <button className="primary danger" disabled={busy} onClick={()=>remove(selected.profile!)}><Trash2 size={17}/>Delete details</button>
   </div>
  </div>}
 </Modal>
}
