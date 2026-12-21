export type LegacyAccess = {
 status: string;
 startedAt: Date;
 expiresAt: Date;
 renewalTermsVersion: string;
 enrollment: {status: string} | null;
};
export type CommercialAccess = {
 startsAt: Date;
 endsAt: Date;
 revokedAt: Date | null;
 subscription: {startsAt: Date; revokedAt: Date | null; contract: {status: string}};
};
type State =
 | {kind:"active"; date:Date; legacyActive:boolean}
 | {kind:"expired"; date:Date; trial:boolean}
 | {kind:"scheduled"; date:Date}
 | {kind:"pending" | "inactive" | "new"};

export function portalMentoryState(student:boolean, legacy:readonly LegacyAccess[], commercial:readonly CommercialAccess[], now:Date):State {
 const active:Date[]=[], scheduled:Date[]=[], expired:{date:Date;trial:boolean}[]=[];
 let pending=false,legacyActive=false;
 for(const sub of legacy){
  const enrollment=sub.enrollment?.status;
  if(student&&enrollment==="ACTIVE"&&sub.status==="ACTIVE"){
   if(sub.startedAt<=now&&sub.expiresAt>now){active.push(sub.expiresAt);legacyActive=true;}
   else if(sub.startedAt>now&&sub.expiresAt>sub.startedAt)scheduled.push(sub.startedAt);
  }
  if((sub.status==="ACTIVE"||sub.status==="EXPIRED")&&(enrollment==="ACTIVE"||enrollment==="EXPIRED")&&sub.startedAt<=now&&sub.expiresAt<=now)
   expired.push({date:sub.expiresAt,trial:sub.renewalTermsVersion.startsWith("manual-trial")});
  if(sub.status==="PENDING"||enrollment==="PENDING")pending=true;
 }
 for(const grant of commercial){
  if(grant.revokedAt||grant.subscription.revokedAt||grant.subscription.contract.status!=="FORMALIZED")continue;
  const start=new Date(Math.max(grant.startsAt.getTime(),grant.subscription.startsAt.getTime()));
  if(grant.endsAt<=start)continue;
  if(start<=now&&grant.endsAt>now)active.push(grant.endsAt);
  else if(start>now)scheduled.push(start);
  else if(grant.endsAt<=now)expired.push({date:grant.endsAt,trial:false});
 }
 if(active.length)return {kind:"active",date:new Date(Math.max(...active.map(d=>d.getTime()))),legacyActive};
 if(scheduled.length)return {kind:"scheduled",date:new Date(Math.min(...scheduled.map(d=>d.getTime())))};
 if(expired.length){const latest=expired.sort((a,b)=>b.date.getTime()-a.date.getTime()||Number(a.trial)-Number(b.trial))[0];return {kind:"expired",...latest};}
 if(pending)return {kind:"pending"};
 return {kind:student||legacy.length||commercial.length?"inactive":"new"};
}
