import {z} from "zod";
export const tabs=["Orders","Fabric","Wages","Stock"] as const;
export const stages=["Cutting","Stitching","Finishing","Packing","Delivery","Delivered"] as const;
export const marSizes=["1 1/8","1 1/4","1 1/2"] as const;
export const pleatSizes=["1","1 1/4","1 1/2"] as const;
export const lengths=["in","cm"] as const;
export const collars=["Point","Button Down","Cutaway","Cutaway+Button","Tab","Band (Chinese)"] as const;
export const stitchingStyles=["Formal","Casual","Unspecified"] as const;
export const packingStyles=["Board","Normal","Boardless"] as const;
export const modelSchema=z.object({
 mar:z.enum(["",...marSizes]),marUnit:z.enum(lengths),
 pleat:z.enum(["",...pleatSizes]),pleatUnit:z.enum(lengths),
 collar:z.enum(["",...collars]),stitching:z.enum(stitchingStyles),packing:z.enum(["",...packingStyles])
});
export type Model=z.infer<typeof modelSchema>;
export const emptyModel:Model={mar:"",marUnit:"in",pleat:"",pleatUnit:"in",collar:"",stitching:"Unspecified",packing:""};
export function modelInfo(m?:Model){
 return {"Mar":m?.mar?m.mar+" "+m.marUnit:"","Back Pleat":m?.pleat?m.pleat+" "+m.pleatUnit:"","Collar":m?.collar||"","Stitching":m?.stitching||"","Packing":m?.packing||""};
}
export const workTypes=["Body","Full Body","Collar+Cuff","Pant","Ladies Dress","Other"] as const;
export type WorkType=typeof workTypes[number];
export const areas=["orders","stitching","packing","owner","employees"] as const;
export type Area=typeof areas[number];
export const titles={orders:"Orders & Fabric",stitching:"Stitching & Finishing",packing:"Packing & Delivery",owner:"Owner",employees:"Employees"};
export const workAreas=["orders","stitching","packing","employees"] as const;
export const staffSchema=z.object({name:z.string().trim().min(1).max(80),email:z.string().trim().toLowerCase().email().max(254),area:z.enum(workAreas)});
export type Member=z.infer<typeof staffSchema>;
export const contactSchema=z.object({
 phone:z.string().trim().max(32).refine(v=>!v||/^\+?[0-9 ()-]+$/.test(v)&&/^\d{7,15}$/.test(v.replace(/\D/g,""))),
 job:z.string().trim().max(80),joined:z.string().refine(v=>!v||validDate(v))
});
export type Contact=z.infer<typeof contactSchema>;
export const blankContact:Contact={phone:"",job:"",joined:""};
export type TeamEntry=Pick<Member,"email"|"name">&Contact&{code?:string,area:Member["area"]|null,registration:string|null,todayPieces:number,totalPieces:number,lastWork:string|null};
export type EventRow={revision:number,actor:string,at:string,description:string,area:Area};
export const periods=["Daily","Weekly","Monthly","All time"] as const;
export const types=["Fabric","Buttons","Zips","Labels","Thread","Other"] as const;
export const units=["metres","pieces","rolls","cones","boxes","packs","kg","dozen","yards","pairs","spools","sets"];
export const garments=["Polo","Kurta","Shirt","Jeans","T-shirt","Dress","Hoodie","Trousers","Other"] as const;
export type Tab=typeof tabs[number];
export type Period=typeof periods[number];
export type Garment=typeof garments[number];
export function nowDay(at=Date.now()){return new Date(at+330*60000).toISOString().slice(0,10)}
export function asDate(d:string){return new Date(d+"T00:00:00Z")}
export function shift(d:string,n:number){return new Date(+asDate(d)+n*86400000).toISOString().slice(0,10)}
const fmt=(opts:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat("en-GB",{...opts,timeZone:"UTC"});
const df={day:fmt({day:"numeric",month:"short",year:"numeric"}),full:fmt({weekday:"short",day:"numeric",month:"short",year:"numeric"}),month:fmt({month:"long",year:"numeric"}),short:fmt({day:"numeric",month:"short"})};
export function date(d:string,type:keyof typeof df="day"){return df[type].format(asDate(d))}
export function validDate(d:string){return /^[1-9]\d{3}-\d\d-\d\d$/.test(d)&&Number.isFinite(+asDate(d))&&shift(d,0)===d}
export function range(d:string,period:Period){
 if(period==="All time")return ["0000-01-01","9999-12-31"];
 if(period==="Weekly"){let start=shift(d,-((asDate(d).getUTCDay()+6)%7));return [start,shift(start,6)]}
 if(period==="Monthly"){let end=asDate(d);end.setUTCMonth(end.getUTCMonth()+1,0);return [d.slice(0,7)+"-01",end.toISOString().slice(0,10)]}
 return [d,d];
}
export function movePeriod(d:string,period:Period,n:number){
 if(period!=="Monthly")return shift(d,period==="Weekly"?n*7:n);
 const month=asDate(d);month.setUTCMonth(month.getUTCMonth()+n,1);return month.toISOString().slice(0,10);
}
const id=z.string().regex(/^[0-9a-zA-Z-]{1,64}$/);
const named={id,name:z.string().trim().min(1).max(100)};
const pieces=z.number().int().min(1).max(9999999);
const day=z.string().refine(validDate);
const amount=z.number().min(0).max(999999999).multipleOf(.001);
export const rowSchema=z.discriminatedUnion("kind",[
 z.object({...named,kind:z.literal("Orders"),pieces,buyer:z.string().trim().max(100),stage:z.enum(stages),due:day,garment:z.enum(garments),model:modelSchema.optional(),stageAt:z.string().datetime().optional()}),
 z.object({...named,kind:z.literal("Fabric"),pieces,per:z.number().min(.001).max(9999).multipleOf(.001),waste:z.number().min(0).max(100).multipleOf(.01)}),
 z.object({...named,...contactSchema.shape,kind:z.literal("Workers"),rate:z.number().min(.01).max(999999).multipleOf(.01).optional()}),
 z.object({...named,kind:z.literal("Wages"),pieces,rate:z.number().min(.01).max(999999).multipleOf(.01),date:day,source:z.object({id,task:z.string().max(100),workerId:z.string().min(1).max(256)}).optional()}),
 z.object({...named,kind:z.literal("Work"),workType:z.enum(workTypes),other:z.string().trim().max(80).optional(),pieces,date:day,workerId:z.string().min(1).max(256).optional(),updatedAt:z.string().datetime().optional()}),
 z.object({...named,kind:z.literal("Stock"),qty:amount,minimum:amount,category:z.enum(types),unit:z.string().trim().min(1).max(24)})
]);
export type Row=z.infer<typeof rowSchema>;
export type Order=Extract<Row,{kind:"Orders"}>;
export type Fabric=Extract<Row,{kind:"Fabric"}>;
export type Stock=Extract<Row,{kind:"Stock"}>;
export type Worker=Extract<Row,{kind:"Workers"}>;
export type Wage=Extract<Row,{kind:"Wages"}>;
export type Work=Extract<Row,{kind:"Work"}>;
export type Book={revision:number,samples:boolean,entries:Row[],events?:EventRow[]};
const data=z.object({samples:z.boolean(),entries:z.array(rowSchema)}).refine(v=>{
 const linked=v.entries.flatMap(e=>e.kind==="Wages"&&e.source?[e.source.id]:[]);
 const workers=v.entries.flatMap(e=>e.kind==="Workers"?[key(e.name)]:[]);
 return new Set(v.entries.map(e=>e.id)).size===v.entries.length&&new Set(linked).size===linked.length&&new Set(workers).size===workers.length;
});
export const backupSchema=z.object({app:z.literal("Stitchbook"),version:z.literal(1),data});
export const requestSchema=z.object({revision:z.number().int().nonnegative(),change:z.discriminatedUnion("type",[
 z.object({type:z.literal("save"),row:rowSchema}),z.object({type:z.literal("delete"),id}),z.object({type:z.literal("replace"),data}),z.object({type:z.literal("step"),id,stage:z.enum(stages)})
])});
export type Change=z.infer<typeof requestSchema>["change"];
// Concurrent teams can save unrelated rows safely. Never retry a full restore or an edit to a changed order.
export function canRetry(previous:Book,latest:Book,change:Change){
 if(change.type==="replace"||previous.samples||latest.samples||latest.revision<=previous.revision)return false;
 const target=change.type==="save"?change.row.id:change.id;
 const row=(book:Book)=>book.entries.find(e=>e.id===target);
 return JSON.stringify(row(previous))===JSON.stringify(row(latest));
}
export function changeBook(book:Book,c:Change):Book{
 const revision=book.revision+1;
 if(c.type==="replace")return {...c.data,revision};
 if(c.type==="delete")return {...book,revision,entries:book.entries.filter(e=>e.id!==c.id)};
 if(c.type==="step")return {...book,revision,entries:book.entries.map(e=>e.kind==="Orders"&&e.id===c.id?{...e,stage:c.stage}:e)};
 const {row}=c;
 const entries=book.entries.some(e=>e.id===row.id)?book.entries.map(e=>e.id===row.id?row:e):[row,...book.entries];
 return {...book,entries,revision};
}
const formatter=new Intl.NumberFormat("en-IN",{maximumFractionDigits:7});
const rupees=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"});
export const num=(n:number)=>formatter.format(n);
export const money=(paise:number)=>rupees.format(paise/100).replace(/\.00$/,"");
export const key=(n:string)=>n.normalize("NFC").trim().toLowerCase().replace(/\s+/g," ");
export const pay=(e:Pick<Wage,"pieces"|"rate">)=>Math.round(e.rate*100)*e.pieces;
export const late=(e:Order,d:string)=>e.stage!=="Delivered"&&e.due<d;
export const low=(e:Stock)=>e.qty<=e.minimum;
export function fabric(e:Pick<Fabric,"per"|"pieces"|"waste">){
 const base=e.pieces*Math.round(e.per*1000)/1000,extra=base*Math.round(e.waste*100)/10000;
 return {base,extra:+extra.toFixed(7),total:+(base+extra).toFixed(7)}
}
// A short display reference lets the owner match same-name uploads to Employee details.
// All access checks and links still use the complete account ID.
export function staffCode(id:string){
 let n=0;
 for(const c of id)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;
 return n.toString(36).toUpperCase().padStart(6,"0");
}
export function payrollLabels(rows:Row[]){
 const groups=new Map<string,Set<string>>(),profiles=new Set<string>();
 const identity=(r:Row)=>r.kind==="Work"?r.workerId:r.kind==="Wages"?r.source?.workerId:undefined;
 for(const r of rows){
  if(r.kind==="Workers")profiles.add(key(r.name));
  const id=identity(r);
  if(!id)continue;
  const k=key(r.name),group=groups.get(k)??new Set<string>();
  group.add(id);groups.set(k,group);
 }
 const labels=new Map<string,Map<string,string>>();
 for(const [k,ids] of groups){
  const names=new Map<string,string>(),used=new Set<string>();
  for(const id of [...ids].sort()){
   const base=" #"+staffCode(id);
   if(ids.size===1&&!profiles.has(k+base.toLowerCase()))continue;
   let suffix=base,i=1;
   while(used.has(suffix))suffix=base+"-"+(++i);
   used.add(suffix);names.set(id,suffix);
  }
  labels.set(k,names);
 }
 return (r:Work|Wage)=>r.name+(labels.get(key(r.name))?.get(identity(r)??"")??"");
}
export function byWorker(rows:Wage[]){
 const label=payrollLabels(rows);
 const m=new Map<string,{name:string,pieces:number,paise:number,count:number}>();
 for(const e of rows){
  const name=label(e),k=key(name),g=m.get(k)??{name,pieces:0,count:0,paise:0};
  g.pieces+=e.pieces;g.paise+=pay(e);g.count++;m.set(k,g);
 }
 return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function workerDirectory(book:Book){
 const label=payrollLabels(book.entries);
 const list=new Map<string,{name:string,profile:Worker|null,pieces:number,paise:number,count:number,last:string}>();
 for(const e of book.entries)if(e.kind==="Workers")list.set(key(e.name),{name:e.name,profile:e,pieces:0,paise:0,count:0,last:""});
 for(const w of book.entries){
  if(w.kind!=="Wages")continue;
  const name=label(w),k=key(name),item=list.get(k)??{name,profile:null,pieces:0,paise:0,count:0,last:""};
  item.pieces+=w.pieces;item.paise+=pay(w);item.count++;
  if(w.date>item.last)item.last=w.date;
  list.set(k,item);
 }
 return [...list.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export type WorkerSummary=ReturnType<typeof workerDirectory>[number];
export function autoGarment(name:string):Garment{
 const n=key(name);
 if(/polo|collar tee/.test(n))return "Polo";
 if(/kurt|salwar|tunic/.test(n))return "Kurta";
 if(/jean|denim/.test(n))return "Jeans";
 if(/hood|sweatshirt|jacket/.test(n))return "Hoodie";
 if(/trouser|pant|chino/.test(n))return "Trousers";
 if(/dress|frock|gown|skirt/.test(n))return "Dress";
 if(/t[\s-]?shirt|tee|jersey/.test(n))return "T-shirt";
 if(/shirt|uniform/.test(n))return "Shirt";
 return "Other";
}
export function examples(d:string):Book{
 const day=(n:number)=>shift(d,n);
 const order=(name:string,buyer:string,pieces:number,n:number,stage:Order["stage"]):Order=>({id:"ord-"+n,kind:"Orders",name,buyer,pieces,due:day(n),stage,garment:autoGarment(name),model:{
  mar:marSizes[Math.abs(n)%3],marUnit:"in",pleat:pleatSizes[Math.abs(n+1)%3],pleatUnit:"in",
  collar:collars[Math.abs(n)%6],stitching:n%2?"Casual":"Formal",packing:packingStyles[Math.abs(n)%3]
 }});
 const fabric=(id:string,name:string,pieces:number,per:number,waste:number):Fabric=>({id,kind:"Fabric",name,pieces,per,waste});
 const wage=(id:string,name:string,pieces:number,rate:number,n:number):Wage=>({id,kind:"Wages",name,pieces,rate,date:day(n)});
 const stock=(id:string,name:string,category:Stock["category"],qty:number,unit:string,minimum:number):Stock=>({id,kind:"Stock",name,category,qty,unit,minimum});
 return {revision:0,samples:true,entries:[
 order("Polo T-shirts","Bluebird Apparel",450,-2,"Stitching"),order("Cotton Kurtis","Meera Textiles",280,0,"Finishing"),
 order("School Uniforms","Green Valley School",600,2,"Cutting"),order("Denim Jeans","Urban Threads",320,3,"Packing"),
 order("Round Neck Tees","Coastline Retail",500,5,"Delivered"),order("Summer Dresses","Anika Boutique",150,-1,"Cutting"),
 order("Pullover Hoodies","North Street",240,7,"Finishing"),order("Formal Trousers","Kochi Workwear",200,9,"Stitching"),
 order("Sports Jerseys","Metro Sports",360,10,"Cutting"),order("Classic Shirts","Evergreen Traders",180,-3,"Delivered"),
 order("Linen Kurtas","Nila Clothing",210,6,"Delivery"),order("Staff Polos","Harbour Cafe",100,-6,"Delivered"),
 fabric("f1","Polo T-shirts",450,1.4,5),fabric("f2","Cotton Kurtis",280,2.25,6),fabric("f3","School Uniforms",600,1.2,4),
 wage("w1","Asha K",48,15,0),wage("w2","Neha P",65,12,0),wage("w3","Ravi Kumar",52,14.5,0),wage("w4","Asha K",16,10,0),
 wage("w5","Ravi Kumar",45,14.5,-1),wage("w6","Neha P",52,12,-4),wage("w7","Asha K",54,15,-10),
 stock("s1","Navy cotton","Fabric",38.5,"metres",50),stock("s2","White shirt buttons","Buttons",850,"pieces",200),
 stock("s3","Black zips, 8 inch","Zips",65,"pieces",100),stock("s4","Size labels","Labels",340,"pieces",150),
 stock("s5","Cotton thread","Thread",24,"cones",10),stock("s6","Blue denim","Fabric",165,"metres",75)
 ]};
}
export const workLabel=(row:Work)=>row.workType==="Other"&&row.other?"Other · "+row.other:row.workType;
export function wageForWork(work:Work,rate:number,wageId:string):Wage{
 if(!work.workerId)throw Error("Only employee uploads can be linked.");
 return {id:wageId,kind:"Wages",name:work.name,date:work.date,pieces:work.pieces,rate,source:{id:work.id,task:workLabel(work),workerId:work.workerId}};
}
export function wageMatches(w:Wage,e?:Work){
 return !!e&&w.source?.id===e.id&&w.source.workerId===e.workerId&&w.name===e.name&&w.pieces===e.pieces&&w.date===e.date&&w.source.task===workLabel(e);
}
export const workQuantity=(rows:Work[])=>rows.reduce((total,row)=>total+row.pieces,0);
export function workTotals(rows:Work[]){
 const groups=new Map<string,{id:string,name:string,manual:boolean,pieces:number,count:number,types:Map<WorkType,number>}>();
 for(const row of rows){
  const id=row.workerId?"account-"+row.workerId:"manual-"+key(row.name);
  const group=groups.get(id)??{id,name:row.name,manual:!row.workerId,pieces:0,count:0,types:new Map<WorkType,number>()};
  group.pieces+=row.pieces;group.count++;
  group.types.set(row.workType,(group.types.get(row.workType)||0)+row.pieces);
  groups.set(id,group);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function filterWork(rows:Work[],period:Period,anchor:string,query:string,type:string){
 const [start,end]=range(anchor,period),search=key(query);
 return rows.filter(r=>r.date>=start&&r.date<=end&&(!type||type===r.workType)&&
  (!search||key(r.name+" "+workLabel(r)+" "+r.date).includes(search)))
  .sort((a,b)=>b.date.localeCompare(a.date)||(b.updatedAt||"").localeCompare(a.updatedAt||""));
}
export function csv(tab:Tab|"Work",rows:Row[]){
 const headings={Work:["Employee","Work date","Work type","Other work","Quantity (pieces)","Recorded by","Last updated (UTC)"],Orders:["Order or buyer","Buyer","Pieces","Due date","Stage",...Object.keys(modelInfo()),"Stage updated (UTC)"],Fabric:["Style","Pieces","Metres per piece","Wastage %","Wastage (m)","Total (m)"],Wages:["Worker","Date","Pieces completed","Rate per piece (₹)","Wage (₹)","Work type","Work reference"],Stock:["Item","Type","Quantity","Unit","Minimum","Stock status"]};
 const lines:(string|number)[][]=[headings[tab]];
 for(const e of rows){
  if(e.kind!==tab)continue;
  switch(e.kind){
   case "Work":lines.push([e.name,e.date,e.workType,e.workType==="Other"?e.other||"":"",e.pieces,e.workerId?"Employee":"Owner",e.updatedAt||""]);break;
   case "Orders":lines.push([e.name,e.buyer,e.pieces,e.due,e.stage,...Object.values(modelInfo(e.model)),e.stageAt||""]);break;
   case "Fabric":lines.push([e.name,e.pieces,e.per,e.waste,fabric(e).extra,fabric(e).total]);break;
   case "Wages":lines.push([e.name,e.date,e.pieces,e.rate,(pay(e)/100).toFixed(2),e.source?.task||"",e.source?.id||""]);break;
   case "Stock":lines.push([e.name,e.category,e.qty,e.unit,e.minimum,low(e)?"Low stock":"In stock"]);break;
  }
 }
 return csvTable(lines);
}
export function csvTable(lines:(string|number)[][]){
 return "\uFEFF"+lines.map(line=>line.map(v=>{
  let s=String(v);if(typeof v==="string"&&/^\s*[=+\-@\t\r]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
 }).join(",")).join("\r\n")+"\r\n";
}
