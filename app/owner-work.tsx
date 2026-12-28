"use client";
import {useState,type FormEvent} from "react";
import {Check,CheckCircle2,ClipboardList,Download,Search,Wallet} from "lucide-react";
import {Picker,download} from "./forms";
import {PeriodSelector} from "./period";
import {csvTable,payrollLabels,date,filterWork,key,money,num,pay,wageForWork,wageMatches,workLabel,workQuantity,type Book,type Period,type Wage,type Work} from "./model";

type WindowProps={today:string,period:Period,anchor:string,setPeriod:(p:Period)=>void,setAnchor:(s:string)=>void};
export type WageSelection={work:Work,wage?:Wage};
export function OwnerWork({book,choose,...periodProps}:WindowProps&{book:Book,choose:(v:WageSelection)=>void}){
 const [query,search]=useState(""),[filter,setFilter]=useState("All work");
 const {period,anchor}=periodProps;
 const label=payrollLabels(book.entries);
 const wages=book.entries.filter(e=>e.kind==="Wages");
 const linked=new Map(wages.filter(e=>e.source).map(w=>[w.source!.id,w]));
 const uploads=book.entries.filter(r=>r.kind==="Work").filter(r=>!!r.workerId);
 const rows=filterWork(uploads,period,anchor,"","").filter(w=>key(label(w)+" "+workLabel(w)+" "+w.date).includes(key(query))).map(work=>{
  const wage=linked.get(work.id),status=!wage?"Needs wage":wageMatches(wage,work)?"Saved":"Review wage";
  return {work,wage,status};
 }).filter(r=>filter==="All work"||filter===r.status);
 const outstanding=rows.filter(r=>r.status!=="Saved").length;
 const total=rows.reduce((n,r)=>n+(r.wage&&r.status==="Saved"?pay(r.wage):0),0);
 function exportList(){
  download(csvTable([["Employee","Date","Work","Pieces","Wage status","Saved rate (₹)","Saved wage (₹)","Upload reference"],
   ...rows.map(({work,wage,status})=>[label(work),work.date,workLabel(work),work.pieces,status,wage?.rate||"",wage?(pay(wage)/100).toFixed(2):"",work.id])]),
   "text/csv;charset=utf-8","Stitchbook-employee-work.csv");
 }
 return <>
  <PeriodSelector {...periodProps}/>
  <section className="panel upload-panel">
   <div className="upload-tools">
    <div className="search"><Search size={19}/><input type="search" placeholder="Search employee or work" aria-label="Search employee or work" value={query} onChange={e=>search(e.target.value)}/></div>
    <Picker label="Wage status" value={filter} onChange={setFilter} options={["All work","Needs wage","Review wage","Saved"]}/>
    <button className="export-csv" disabled={!rows.length} onClick={exportList}><Download size={17}/>Export CSV</button>
   </div>
   <div className="upload-summary">
    <span>Pieces<b>{num(workQuantity(rows.map(r=>r.work)))}</b></span>
    <span>To check<b>{num(outstanding)}</b></span>
    <span>Wages ready<b>{money(total)}</b></span>
   </div>
   {rows.length?<ul className="upload-list">{rows.map(({work,wage,status})=><li key={work.id}>
    <div className="upload-name"><span>{Array.from(work.name)[0]?.toLocaleUpperCase()}</span><div><b>{label(work)}</b><small>{date(work.date)}</small></div></div>
    <div className="upload-task"><b>{workLabel(work)}</b><small>{num(work.pieces)} pieces</small></div>
    <div className="upload-value">
     {wage?<><b>{money(pay(wage))}</b><small className={status==="Saved"?"teal":"red"}>{status==="Saved"?<><CheckCircle2 size={15}/> Saved to Wages</>:"Work changed"}</small></>:<span>Needs wage</span>}
    </div>
    <button className={status==="Saved"?"secondary":"primary"} onClick={()=>choose({work,wage})}><Wallet size={17}/>{wage?status==="Saved"?"Edit rate":"Review wage":"Set wage"}</button>
   </li>)}</ul>:<div className="empty">
    <ClipboardList size={34}/><h2>{query||filter!=="All work"?"No matching work":"No uploads for this period"}</h2>
    <p>Saved employee work appears here automatically.</p>
    {(period!=="All time"||query||filter!=="All work")&&<button className="secondary" onClick={()=>{periodProps.setPeriod("All time");search("");setFilter("All work")}}>Show all work</button>}
   </div>}
   <p className="hint upload-note">Checks for updates every 10 seconds. Wages ready includes only saved wages that match the current work.</p>
  </section>
 </>
}
export function UploadWage({work,wage,book,busy,close,save}:WageSelection&{book:Book,busy:boolean,close:()=>void,save:(v:Wage)=>void}){
 const display=payrollLabels(book.entries)(work);
 const last=book.entries.find((r):r is Wage=>r.kind==="Wages"&&r.source?.workerId===work.workerId&&r.source?.task===workLabel(work));
 const person=book.entries.find(r=>r.kind==="Workers"&&key(r.name)===key(display));
 const suggested=last?.rate??(person?.kind==="Workers"?person.rate:undefined);
 const [rate,setRate]=useState((wage?.rate??suggested)?.toString()||"");
 const changed=wage&&!wageMatches(wage,work);
 const amount=pay({pieces:work.pieces,rate:Number(rate)||0});
 function submit(e:FormEvent){
  e.preventDefault();
  if(!busy)save(wageForWork(work,Number(rate),wage?.id||crypto.randomUUID()));
 }
 return <form onSubmit={submit}>
  <div className="fields">
   <div className="upload-name"><span>{Array.from(work.name)[0]?.toLocaleUpperCase()}</span><div><b>{display}</b><small>{date(work.date)} · {workLabel(work)}</small></div></div>
   {changed&&<p className="review-alert">The employee changed this work. The previous wage was {money(pay(wage))} for {num(wage.pieces)} pieces of {wage.source?.task}. Check the new details before saving.</p>}
   <label>Rate per piece (₹)<input type="number" inputMode="decimal" min=".01" max="999999" step=".01" disabled={busy} required placeholder="e.g. 12.50" value={rate} onChange={e=>setRate(e.target.value)}/></label>
   {!wage&&suggested&&<p className="hint">{last?"Based on the last rate for this work.":"Based on the worker’s usual rate."} You can change it.</p>}
   <div className="estimate" role="status"><div>Pieces completed<b>{num(work.pieces)}</b></div><div>Total wage<b>{money(amount)}</b></div></div>
  </div>
  <div className="buttons">
   <button type="button" className="secondary" onClick={close} disabled={busy}>Cancel</button>
   <button type="submit" className="primary" disabled={busy||!(Number(rate)>0)}><Check size={18}/>{busy?"Saving…":wage?"Update wage":"Save wage"}</button>
  </div>
 </form>
}
