const statuses=['DRAFT','SENT','ACCEPTED','REJECTED','CANCELLED'];
const scalar=(value:unknown,max=150)=>typeof value==='string'?value.trim().slice(0,max):'';
function dateStart(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+'T00:00:00-03:00');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?date:null;
}
export function proposalFilters(q:{proposal?:unknown;application?:unknown;status?:unknown;page?:unknown;q?:unknown;from?:unknown;until?:unknown}){
 const proposal=scalar(q.proposal),application=scalar(q.application),search=scalar(q.q);
 const status=statuses.includes(scalar(q.status))?scalar(q.status):'';
 const from=scalar(q.from,10),until=scalar(q.until,10);
 const start=dateStart(from),last=dateStart(until),end=last?new Date(last.getTime()+86400000):null;
 const invalidPeriod=!!(from&&!start||until&&!last||start&&end&&start>=end);
 return {proposal,application,search,status,from,until,start,end,invalidPeriod,page:Math.max(1,Math.min(10000,parseInt(scalar(q.page),10)||1))};
}
export function proposalListUrl(filter:ReturnType<typeof proposalFilters>,page=1){
 const params=new URLSearchParams();
 for(const [key,val] of Object.entries({application:filter.application,status:filter.status,q:filter.search,from:filter.from,until:filter.until}))if(val)params.set(key,val);
 if(page>1)params.set('page',String(page));
 return params.toString();
}
export function proposalTitle(answers:unknown,name?:string|null,email?:string|null){
 const candidate=answers&&typeof answers==='object'&&'name' in answers&&typeof answers.name==='string'?answers.name.trim():'';
 return candidate||name?.trim()||email||'Titular indisponível';
}
