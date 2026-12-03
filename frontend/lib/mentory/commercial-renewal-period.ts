export function renewalPeriod(now:Date,previousEnd:Date|null,months:number){
 if(!Number.isFinite(now.getTime())||(previousEnd!==null&&!Number.isFinite(previousEnd.getTime()))||!Number.isInteger(months)||months<1||months>120)return null;
 const startsAt=new Date(Math.max(now.getTime(),previousEnd?.getTime()??now.getTime()));
 const endsAt=new Date(startsAt);
 const day=endsAt.getUTCDate();
 endsAt.setUTCDate(1);
 endsAt.setUTCMonth(endsAt.getUTCMonth()+months);
 const last=new Date(endsAt);
 last.setUTCMonth(last.getUTCMonth()+1,0);
 endsAt.setUTCDate(Math.min(day,last.getUTCDate()));
 return {startsAt,endsAt};
}
