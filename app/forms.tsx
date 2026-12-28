import {useEffect,useRef,useState,type ReactNode,type FormEvent} from "react";
import {Check,ChevronDown,CloudDownload,FileSpreadsheet,FileUp,LoaderCircle,Minus,Plus,Trash2,X} from "lucide-react";
import {autoGarment,backupSchema,csv,date,fabric,garments,key,money,num,pay,workLabel,rowSchema,stages,tabs,types,units,type Book,type Garment,type Order,type Row,type Stock,type Tab} from "./model";
import {emptyModel,marSizes,pleatSizes,collars,stitchingStyles,packingStyles,type Model} from "./model";
import {Cloth,Step} from "./art";
export const labels={
 Orders:{name:"order",add:"Add order",save:"Save order",search:"Search orders or buyers"},
 Fabric:{name:"calculation",add:"Calculate fabric",save:"Save calculation",search:"Search styles"},
 Wages:{name:"wage entry",add:"Add wages",save:"Save wages",search:"Search workers"},
 Stock:{name:"item",add:"Add item",save:"Save item",search:"Search stock"}
};
type Basic={busy:boolean,close:()=>void};
export function Modal({title,children,close,busy,error}:{title:string,children:ReactNode,error:string}&Basic){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const el=ref.current!;el.showModal();
  const old=document.body.style.overflow;document.body.style.overflow="hidden";
  return ()=>{el.close();document.body.style.overflow=old};
 },[]);
 return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===ref.current&&!busy)close()}}>
  <div className="inside">
   <div className="modal-head"><h2 id="dialog-title">{title}</h2><button className="icon" aria-label="Close" onClick={close} disabled={busy}><X/></button></div>
   {error&&<div role="alert" className="error">{error}</div>}{children}
  </div>
 </dialog>
}
export function Picker({options,value,onChange,label,icon,display,cls="",disabled=false}:{
 options:readonly string[],value:string,onChange:(v:string)=>void,label:string,icon?:ReactNode,display?:ReactNode,cls?:string,disabled?:boolean
}){
 return <span className={"picker "+cls}>{icon}<span>{display??value}</span><ChevronDown size={16} className="down"/>
 <select value={value} onChange={e=>onChange(e.currentTarget.value)} aria-label={label} disabled={disabled}>
 {options.map(o=><option value={o} key={o}>{o}</option>)}</select></span>
}
function Buttons({busy,close,title,danger=false,icon}:{title:string,danger?:boolean,icon?:ReactNode}&Basic){
 return <div className="buttons"><button type="button" className="secondary" disabled={busy} onClick={close}>Cancel</button>
 <button className={"primary"+(danger?" danger":"")} type="submit" disabled={busy}>
 {busy?<LoaderCircle className="spin" size={18}/>:icon??(danger?<Trash2 size={18}/>:<Check size={19}/>)}{busy?"Saving…":title}</button></div>
}
function ModelFields({value:m,update}:{value:Model,update:(m:Model)=>void}){
 const choice=(field:"mar"|"pleat"|"collar"|"stitching"|"packing",title:string,options:readonly string[])=>
  <label>{title}<Picker label={title} value={m[field]||"Choose"} options={field==="stitching"?options:["Choose",...options]} onChange={v=>update({...m,[field]:v==="Choose"?"":v})}/></label>;
 const unit=(field:"marUnit"|"pleatUnit",title:string)=>
  <label>Unit<Picker label={title+" unit"} value={m[field]==="in"?"Inches":"cm"} options={["Inches","cm"]} onChange={v=>update({...m,[field]:v==="Inches"?"in":"cm"})}/></label>;
 return <fieldset className="model-form">
 <legend>Model</legend>
 <div className="measure">{choice("mar","Mar",marSizes)}{unit("marUnit","Mar")}</div>
 <div className="measure">{choice("pleat","Back Pleat",pleatSizes)}{unit("pleatUnit","Back Pleat")}</div>
 {choice("collar","Collar",collars)}
 <div className="pair">{choice("stitching","Stitching",stitchingStyles)}{choice("packing","Packing",packingStyles)}</div>
 </fieldset>
}
export function Editor({tab,book,edit,today,busy,close,save,full}:Basic&{tab:Tab,book:Book,edit?:Row,today:string,save:(v:Row)=>void,full:boolean}){
 const [model,update]=useState<Model>(edit?.kind==="Orders"&&edit.model?edit.model:emptyModel);
 const stageOptions=full?stages:edit?.kind==="Orders"&&edit.stage!=="Cutting"?[edit.stage]:["Cutting","Stitching"];
 const [v,set]=useState<Record<string,string>>(()=>{
  const values:Record<string,string>={name:"",buyer:"",garment:"Auto",stage:"Cutting",due:"",pieces:"",per:"",waste:"5",rate:"",date:today,category:"Fabric",qty:"",minimum:"",unit:"metres",custom:""};
  if(edit)for(const [k,s] of Object.entries(edit))values[k]=String(s);
  if(!units.includes(values.unit)){values.custom=values.unit;values.unit="Custom"}
  if(edit?.kind==="Orders"&&edit.garment===autoGarment(edit.name))values.garment="Auto";
  return values;
 });
 const [problem,issue]=useState("");
 const f=(k:string,s:string)=>{
  issue("");
  const person=tab==="Wages"&&k==="name"&&!edit?book.entries.find(r=>r.kind==="Workers"&&key(r.name)===key(s)):undefined;
  set(old=>({...old,[k]:s,...(person?.kind==="Workers"&&person.rate?{rate:String(person.rate)}:{})}));
 };
 const garment=v.garment==="Auto"?autoGarment(v.name):v.garment as Garment;
 const pieces=+v.pieces,per=+v.per,waste=+v.waste,rate=+v.rate;
 const metres=fabric({pieces,per,waste});
 const text=(field:string,placeholder:string,list?:string)=><input type="text" value={v[field]} maxLength={field==="custom"?24:100} required={field!=="buyer"} placeholder={placeholder} onChange={e=>f(field,e.target.value)} list={list} autoComplete="off"/>;
 const number=(k:string,label:string,min:number,max:number,step:number,placeholder:string)=><label>{label}<input type="number" required inputMode={step===1?"numeric":"decimal"} min={min} max={max} step={step} value={v[k]} placeholder={placeholder} onChange={e=>f(k,e.target.value)}/></label>;
 const count=number("pieces",tab==="Wages"?"Pieces completed":"Number of pieces",1,9999999,1,"e.g. 100");
 const dateInput=(k:string,label:string)=><label>{label}<input type="date" required min="1000-01-01" max="9999-12-31" value={v[k]} onChange={e=>f(k,e.target.value)}/></label>;
 const hints=[...new Map(book.entries.filter(r=>r.kind===tab||tab==="Wages"&&r.kind==="Workers"||tab==="Fabric"&&r.kind==="Orders").map(r=>[key(r.name),r.name])).values()];
 function submit(e:FormEvent){
  e.preventDefault();
  const result=rowSchema.safeParse({...v,model,id:edit?.id||crypto.randomUUID(),kind:tab,garment,pieces,per,waste,rate,qty:+v.qty,minimum:+v.minimum,unit:v.unit==="Custom"?v.custom:v.unit});
  if(!result.success){issue("Check the name, date and numbers. Enter a name with more than just spaces.");return}
  save(result.data);
 }
 return <form onSubmit={submit}>
 <div className="fields">
 {tab==="Orders"?<>
  <div className="name-field">
   <Picker label="Garment picture" cls="cloth-pick" value={v.garment} display={<Cloth type={garment}/>} options={["Auto",...garments]} onChange={s=>f("garment",s)}/>
   <label>Order or buyer name{text("name","e.g. Polo T-shirts")}</label>
  </div>
  <label><span>Buyer <span className="muted">(optional)</span></span>{text("buyer","e.g. Bluebird Apparel","buyers")}</label>
  <datalist id="buyers">{[...new Set(book.entries.filter((r):r is Order=>r.kind==="Orders"&&!!r.buyer).map(r=>r.buyer))].map(b=><option value={b} key={b}/>)}</datalist>
  <div className="pair">{count}{dateInput("due","Due date")}</div>
  <label>Stage{stageOptions.length===1?<span className={"stage static "+v.stage}><Step s={v.stage as Order["stage"]}/>{v.stage}</span>:<Picker options={stageOptions} label="Production stage" value={v.stage} onChange={s=>f("stage",s)} icon={<Step s={v.stage as Order["stage"]}/>}/>}</label>
  <ModelFields value={model} update={update}/>
 </>:<>
  <label>{tab==="Fabric"?"Style name":tab==="Wages"?"Worker name":"Item name"}{text("name",tab==="Fabric"?"e.g. Cotton shirt":tab==="Wages"?"e.g. Asha K":"e.g. Blue cotton","suggestions")}</label>
  <datalist id="suggestions">{hints.map(h=><option key={h} value={h}/>)}</datalist>
 </>}
 {tab==="Fabric"&&<>
  {count}
  <div className="pair">{number("per","Metres per piece",.001,9999,.001,"e.g. 1.5")}{number("waste","Wastage (%)",0,100,.01,"e.g. 5")}</div>
  <div className="estimate" role="status"><div>Fabric for pieces<b>{num(metres.base)} m</b></div><div>Extra for wastage<b>{num(metres.extra)} m</b></div><div>Total to order<b>{num(metres.total)} m</b></div></div>
 </>}
 {tab==="Wages"&&<>
  <div className="pair">{count}{number("rate","Rate per piece (₹)",.01,999999,.01,"e.g. 12.50")}</div>
  {dateInput("date","Date")}<div className="estimate" role="status"><div>Total wage<b>{money(pay({pieces,rate}))}</b></div></div>
 </>}
 {tab==="Stock"&&<>
  <div className="pair">
   <label>Item type<Picker options={types} value={v.category} label="Item type" onChange={s=>set(prev=>({...prev,category:s,unit:s==="Fabric"?"metres":s==="Thread"?"cones":"pieces"}))}/></label>
   <label>Unit<Picker options={[...units,"Custom"]} value={v.unit} label="Unit" onChange={s=>f("unit",s)}/></label>
  </div>
  {v.unit==="Custom"&&<label>Unit name{text("custom","e.g. bundles")}</label>}
  <div className="pair">{number("qty","Quantity",0,999999999,.001,"e.g. 80")}{number("minimum","Minimum level",0,999999999,.001,"e.g. 20")}</div>
  <p className="hint">Low stock shows at or below the minimum level.</p>
 </>}
 {book.samples&&<p className="hint">Saving this entry clears sample data from all apps.</p>}
 {problem&&<p role="alert" className="error">{problem}</p>}
 </div>
 <Buttons close={close} busy={busy} title={edit?"Save changes":labels[tab].save}/>
 </form>
}
export function Adjust({row,busy,close,save,positive}:Basic&{row:Stock,positive:boolean,save:(row:Stock)=>void}){
 const [add,setAdd]=useState(positive),[amount,setAmount]=useState("");
 const qty=Math.round((row.qty+(add?1:-1)*Number(amount))*1000)/1000;
 return <form onSubmit={e=>{e.preventDefault();if(qty>=0&&qty<=999999999)save({...row,qty})}}>
  <div className="fields"><p><b>{row.name}</b> · {num(row.qty)} {row.unit} in stock</p>
   <div className="switch"><button type="button" aria-pressed={add} onClick={()=>setAdd(true)}><Plus size={18}/>Add stock</button>
   <button type="button" aria-pressed={!add} onClick={()=>setAdd(false)}><Minus size={18}/>Use stock</button></div>
   <label>Quantity to {add?"add":"use"} ({row.unit})<input type="number" value={amount} onChange={e=>setAmount(e.target.value)} min=".001" step=".001" required inputMode="decimal" max={add?999999999-row.qty:row.qty} placeholder="Enter quantity"/></label>
   {qty<0?<div role="alert" className="error">You only have {num(row.qty)} {row.unit}.</div>:<div className="estimate"><div>New quantity<b>{num(qty)} {row.unit}</b></div></div>}
  </div>
  <Buttons close={close} busy={busy} title="Update stock"/>
 </form>
}
export function Confirm({row,busy,close,confirm}:Basic&{row?:Row,confirm:()=>void}){
 return <form onSubmit={e=>{e.preventDefault();confirm()}}>
 <div className="fields"><p>{row?<>Delete <b>{row.name}</b>{row.kind==="Orders"&&row.buyer?" for "+row.buyer:""}{row.kind==="Work"?" ("+workLabel(row)+", "+num(row.pieces)+" pcs, "+date(row.date)+")":""}{row.kind==="Wages"?" ("+date(row.date)+", "+money(pay(row))+")":""}? This can’t be undone.</>:
 "This removes the examples from all apps so you can start with empty lists."}</p></div>
 <Buttons busy={busy} close={close} danger title={row?"Delete":"Clear samples"}/></form>
}
export function download(text:string,mime:string,name:string){
 const href=URL.createObjectURL(new Blob([text],{type:mime})),a=document.createElement("a");
 a.href=href;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000);
}
type Saved=ReturnType<typeof backupSchema.parse>;
export function Backup({book,visible,tab,today,busy,close,restore}:Basic&{book:Book,visible:Row[],tab:Tab,today:string,restore:(data:Saved["data"])=>void}){
 const input=useRef<HTMLInputElement>(null);
 const [file,setFile]=useState<Saved|null>(null),[msg,info]=useState(""),[err,report]=useState(""),[reading,setReading]=useState(false);
 const prefix=book.samples?"Stitchbook-sample-":"Stitchbook-";
 function exportFull(){
  const backup:Saved={app:"Stitchbook",version:1,data:{entries:book.entries,samples:book.samples}};
  download(JSON.stringify(backup,null,2),"application/json",prefix+"backup-"+today+".json");
  info("Backup download started. Keep the file in a safe place.");report("");
 }
 function exportCSV(){
  download(csv(tab,visible),"text/csv;charset=utf-8",prefix+tab+"-"+today+".csv");info("CSV download started.");report("");
 }
 async function read(f:File){
  info("");report("");setReading(true);
  try{setFile(backupSchema.parse(JSON.parse(await f.text())))}catch{report("Choose a valid Stitchbook backup (.json). Your records are unchanged.")}finally{setReading(false)}
 }
 if(file)return <form onSubmit={e=>{e.preventDefault();restore(file.data)}}>
  <div className="fields"><h3>Replace production records?</h3><p>This backup will replace orders, fabric, wages, worker profiles and stock. Employee work stays unchanged. You can’t undo this.</p>
   <div className="counts">{[...tabs,"Workers"].map(t=><span key={t}>{t}<b>{file.data.entries.filter(v=>v.kind===t).length}</b></span>)}</div>
   <button type="button" className="secondary" onClick={exportFull}><CloudDownload size={19}/>Back up current records first</button>
   {msg&&<p role="status" className="hint">{msg}</p>}
  </div><Buttons busy={busy} close={close} danger icon={<FileUp size={18}/>} title="Replace records"/>
 </form>;
 return <div className="fields backup">
  <p className="hint">{book.samples?"These downloads contain sample data.":"Records are saved in your private account. Keep a backup for an extra copy."}</p>
  <button onClick={exportFull}><CloudDownload/><span>Download backup<small>Includes employee work for reference. Account and employee contact details are excluded.</small></span></button>
  <button onClick={exportCSV} disabled={!visible.length}><FileSpreadsheet/><span>Export {tab} to CSV<small>{visible.length} {visible.length===1?"entry":"entries"} matching your current filters</small></span></button>
  <button disabled={reading} onClick={()=>input.current?.click()}><FileUp/><span>Restore a backup<small>Restore orders, fabric, worker profiles, wages and stock</small></span></button>
  <input type="file" hidden ref={input} accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void read(f)}}/>
  {msg&&<p role="status" className="hint">{msg}</p>}{err&&<p role="alert" className="error">{err}</p>}
 </div>
}
