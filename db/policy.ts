import {stages,changeBook,nowDay,date,workLabel,wageMatches,key, type Book,type Change,type Area,type Row,type EventRow,type Order} from "../app/model";
export type Access={owner:string,role:Area,actor:string,email:string,subject?:string,workId?:string};
export type Mutation=Exclude<Change,{type:"step"}>;
export function permitted(access:Access,area:Area){
 if(area==="employees")return access.role!=="owner"&&!!access.subject&&access.subject!==access.owner;
 return access.role==="owner"||access.role===area;
}
export function visibleIn(row:Row,area:Area,user?:Access){
 if(area==="employees")return row.kind==="Work"&&!!user&&permitted(user,area)&&row.workerId===(user.workId??user.subject);
 if(area==="owner")return true;
 if(area==="orders")return row.kind==="Orders"||row.kind==="Fabric";
 if(row.kind!=="Orders")return false;
 if(area==="stitching")return row.stage==="Stitching"||row.stage==="Finishing";
 return row.stage==="Packing"||row.stage==="Delivery"||row.stage==="Delivered";
}
export function project(book:Book,area:Area,user?:Access):Book{
 if(area==="owner")return book;
 return {entries:book.entries.filter(e=>visibleIn(e,area,user)),revision:book.revision,samples:book.samples};
}
const kindName={Orders:"order",Fabric:"fabric calculation",Stock:"stock item",Wages:"wage entry",Workers:"worker",Work:"work entry"};
export function plan(access:Access,area:Area,book:Book,change:Change,at:string):{mutation:Mutation,event:EventRow}|null{
 if(!permitted(access,area))return null;
 let mutation:Mutation,description:string;
 if(change.type==="replace"){
  if(area!=="owner")return null;
  const work=book.entries.filter(e=>e.kind==="Work");
  const ids=new Set(work.map(e=>e.id));
  const restored=change.data.entries.filter(e=>e.kind!=="Work");
  if(restored.some(e=>ids.has(e.id)))return null;
  mutation={type:"replace",data:{entries:[...restored,...work],samples:!work.length&&change.data.samples}};
  description=book.samples&&!change.data.samples&&!change.data.entries.length?"Cleared sample data":"Restored a backup ("+restored.length+" entries)";
 }else{
  const id=change.type==="save"?change.row.id:change.id;
  const old=book.entries.find(e=>e.id===id);
  if(old&&(!visibleIn(old,area,access)||old.kind==="Work"&&area!=="employees"))return null;
  if(change.type==="step"){
   if(old?.kind!=="Orders")return null;
   const from=stages.indexOf(old.stage),to=stages.indexOf(change.stage);
   if(from===to||area!=="owner"&&Math.abs(to-from)!==1)return null;
   if(area==="orders"&&(old.stage!=="Cutting"||change.stage!=="Stitching"))return null;
   const row:Order={...old,stage:change.stage,stageAt:at};
   mutation={type:"save",row};
   description=old.name+" · "+old.stage+" to "+row.stage;
  }else{
   if(area!=="owner"&&area!=="orders"&&area!=="employees")return null;
   if(change.type==="delete"){
    if(!old)return null;
    mutation=change;
    description="Deleted "+kindName[old.kind]+" · "+old.name;
    if(old.kind==="Work")description+=" · "+workLabel(old)+" · "+old.pieces+" pcs · "+date(old.date);
   }else{
    let row=change.row;
    if(row.kind==="Work"){
     if(area!=="employees"||!access.subject||row.date>nowDay(Date.parse(at)))return null;
     if(!old&&book.entries.some(e=>e.kind==="Wages"&&e.source?.id===id))return null;
     const workerId=access.workId??access.subject;
     const name=access.actor;
     const detail=row.workType==="Other"&&row.other?.trim()?{other:row.other.trim()}:{};
     row={id:row.id,kind:"Work",workType:row.workType,...detail,pieces:row.pieces,date:row.date,name,updatedAt:at,workerId};
    }
    if(!visibleIn(row,area,access)||old&&old.kind!==row.kind)return null;
    if(row.kind==="Wages"){
     const source=row.source;
     if(old?.kind==="Wages"&&source?.id!==old.source?.id)return null;
     if(source){
      const work=book.entries.find(e=>e.id===source.id);
      if(work?.kind!=="Work"||!work.workerId||!wageMatches(row,work))return null;
      if(book.entries.some(e=>e.kind==="Wages"&&e.source?.id===source.id&&e.id!==id))return null;
     }
    }
    if(row.kind==="Workers"){
     const workerName=key(row.name);
     if(book.entries.some(e=>e.kind==="Workers"&&e.id!==id&&key(e.name)===workerName))return null;
     if(old?.kind==="Workers"&&key(old.name)!==workerName&&book.entries.some(e=>e.kind==="Wages"&&[key(old.name),workerName].includes(key(e.name))))return null;
    }
    if(row.kind==="Orders"){
     const before=old?.kind==="Orders"?old:undefined;
     if(area==="orders"&&row.stage!==before?.stage&&
       !((!before||before.stage==="Cutting")&&["Cutting","Stitching"].includes(row.stage)))return null;
     row={...row,stageAt:before?.stage===row.stage?before.stageAt:at};
    }
    const summary=row.kind==="Orders"?row.pieces+" pieces · "+row.stage:row.kind==="Stock"?row.qty+" "+row.unit:
      row.kind==="Workers"?(row.job||"Worker details"):row.kind==="Work"?workLabel(row)+" · "+row.pieces+" pcs · "+date(row.date):row.pieces+" pieces";
    description=(old?"Edited ":"Added ")+kindName[row.kind]+" · "+row.name+" · "+summary;
    mutation=book.samples?{type:"replace",data:{samples:false,entries:[row]}}:{type:"save",row};
   }
  }
 }
 // Virtual samples only live in memory until their first change.
 if(book.revision===0&&mutation.type!=="replace"){
  const next=changeBook(book,mutation);
  mutation={type:"replace",data:{entries:next.entries,samples:next.samples}};
 }
 if(book.samples&&change.type!=="save"&&change.type!=="replace")description="Sample · "+description;
 const event={area,revision:book.revision+1,actor:access.actor,description,at};
 return {mutation,event};
}
