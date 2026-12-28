import {CalendarDays,ChevronLeft,ChevronRight} from "lucide-react";
import {periods,range,date,movePeriod,validDate,type Period} from "./model";
export function PeriodSelector({period,anchor,setPeriod,setAnchor,today}:{period:Period,anchor:string,setPeriod:(p:Period)=>void,setAnchor:(s:string)=>void,today:string}){
 const [start,end]=range(anchor,period);
 const move=(n:number)=>{try{const d=movePeriod(anchor,period,n);if(validDate(d))setAnchor(d)}catch{}};
 return <section className="period">
  <div className="switch">{periods.map(p=><button onClick={()=>setPeriod(p)} key={p} aria-pressed={p===period}>{p}</button>)}</div>
  {period!=="All time"&&<div className="range">
   {!(start<=today&&end>=today)&&<button onClick={()=>setAnchor(today)} className="today-btn">Today</button>}
   <button className="icon" onClick={()=>move(-1)} aria-label="Previous period"><ChevronLeft/></button>
   <label className="date-pick"><CalendarDays size={18}/>{period==="Daily"?date(anchor):period==="Monthly"?date(anchor,"month"):date(start,start.slice(0,4)===end.slice(0,4)?"short":"day")+" – "+date(end)}
    <input type="date" min="1000-01-01" max="9999-12-31" aria-label="Choose date" value={anchor} onClick={e=>{try{e.currentTarget.showPicker()}catch{}}} onChange={e=>{if(validDate(e.target.value))setAnchor(e.target.value)}}/>
   </label>
   <button className="icon" onClick={()=>move(1)} aria-label="Next period"><ChevronRight/></button>
  </div>}
 </section>
}
