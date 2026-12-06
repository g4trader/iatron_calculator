export type AccessPeriod={startsAt:Date;endsAt:Date};
export function continuousAccessEnd(periods:readonly AccessPeriod[],now:Date):Date|null{
 const time=now.getTime();
 let end=time;
 for(const p of [...periods].sort((a,b)=>a.startsAt.getTime()-b.startsAt.getTime())){
  if(p.startsAt.getTime()>end)break;
  if(p.endsAt.getTime()>end)end=p.endsAt.getTime();
 }
 return end>time?new Date(end):null;
}
export function expiresWithin(periods:readonly AccessPeriod[],now:Date,horizon:Date):boolean{
 const end=continuousAccessEnd(periods,now);
 return end!==null&&end.getTime()<=horizon.getTime();
}
