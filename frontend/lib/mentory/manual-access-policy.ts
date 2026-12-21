export type ManualMode="trial"|"courtesy"|"commercial";
export type LegacyRecord={id:string;status:string;startedAt:Date;expiresAt:Date;renewalTermsVersion:string;priceCents:number;enrollment:{status:string}|null};
export function legacyMode(record:Pick<LegacyRecord,"renewalTermsVersion"|"priceCents">):ManualMode|"other"{
 if(record.renewalTermsVersion.startsWith("manual-trial-")&&record.priceCents===0)return "trial";
 if(record.renewalTermsVersion.startsWith("manual-courtesy-")&&record.priceCents===0)return "courtesy";
 if(record.renewalTermsVersion.startsWith("manual-commercial-")&&record.priceCents>0)return "commercial";
 return "other";
}
export function manualOptions(record:LegacyRecord,now:Date):ManualMode[]{
 const mode=legacyMode(record);
 if(record.startedAt>now||!record.enrollment)return [];
 if(record.expiresAt>now){
  if(record.status!=="ACTIVE"||record.enrollment.status!=="ACTIVE")return [];
  return mode==="other"?[]:[mode];
 }
 if(!["ACTIVE","EXPIRED"].includes(record.status)||!["ACTIVE","EXPIRED"].includes(record.enrollment.status))return [];
 return mode==="trial"?["trial","courtesy"]:["courtesy"];
}
type Plan={ok:true;operation:"extend"|"create";startsAt:Date;expiresAt:Date}|{ok:false;error:string};
const fail=(error:string):Plan=>({ok:false,error});
export function planManualAccess(input:{mode:"trial"|"courtesy";days:number;reason:string;renew:boolean;expectedExpiresAt?:string;selected:LegacyRecord|null;current:readonly LegacyRecord[];commercialCoverage:boolean;now:Date}):Plan{
 const {mode,days,reason,renew,selected,current,commercialCoverage,now}=input;
 if(!Number.isInteger(days)||days<1||days>730)return fail("Informe de 1 a 730 dias.");
 if(reason.trim().length<8||reason.trim().length>500)return fail("Informe um motivo de 8 a 500 caracteres.");
 if(commercialCoverage)return fail("Já existe vigência comercial ativa ou programada. Consulte o contrato antes de conceder outro acesso.");
 if(renew){
  if(!selected||selected.expiresAt.toISOString()!==input.expectedExpiresAt)return fail("A vigência mudou ou não foi localizada. Atualize a página.");
  if(!manualOptions(selected,now).includes(mode))return fail("A modalidade não é permitida para este acesso.");
  if(current.some(c=>c.id!==selected.id))return fail("Há outro acesso vigente ou programado. Gerencie o acesso atual.");
  if(selected.expiresAt>now)return {ok:true,operation:"extend",startsAt:selected.startedAt,expiresAt:new Date(selected.expiresAt.getTime()+days*86400000)};
 }else if(current.length)return fail("Já existe acesso ativo ou programado. Gerencie a vigência existente.");
 return {ok:true,operation:"create",startsAt:now,expiresAt:new Date(now.getTime()+days*86400000)};
}
