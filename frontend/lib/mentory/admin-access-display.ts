export type AccessDisplayStatus = "active" | "expired" | "pending" | "scheduled" | "canceled" | "suspended" | "revoked" | "inactive";
export const accessStatusLabels: Record<AccessDisplayStatus,string> = {
 active:"Ativo", expired:"Vencido", pending:"Pendente", scheduled:"Agendado", canceled:"Cancelado", suspended:"Suspenso", revoked:"Revogado", inactive:"Inativo"
};
export function enrollmentDisplayStatus(enrollmentStatus:string, subscription:{status:string;startedAt:Date;expiresAt:Date},now:Date):AccessDisplayStatus {
 const {status,startedAt,expiresAt}=subscription;
 if(status==="CANCELED"||enrollmentStatus==="CANCELED")return "canceled";
 if(status==="EXPIRED"||enrollmentStatus==="EXPIRED")return "expired";
 if(status==="PENDING"||enrollmentStatus==="PENDING")return "pending";
 if(status!=="ACTIVE"||enrollmentStatus!=="ACTIVE")return "inactive";
 if(expiresAt<=now)return "expired";
 if(startedAt>now)return "scheduled";
 return "active";
}
export function licenseDisplayStatus(license:{status:string;startsAt:Date|null;endsAt:Date|null;revokedAt:Date|null},now:Date):AccessDisplayStatus {
 if(license.status==="REVOKED")return "revoked";
 if(license.status==="INACTIVE"||license.revokedAt)return "suspended";
 if(license.status==="EXPIRED")return "expired";
 if(license.status==="PENDING")return "pending";
 if(license.status!=="ACTIVE"||!license.endsAt)return "inactive";
 if(license.endsAt<=now)return "expired";
 if(license.startsAt&&license.startsAt>now)return "scheduled";
 return "active";
}
export function groupAccessRows<T extends {status:AccessDisplayStatus;endsAt:Date|null}>(rows:readonly T[]){
 const active=rows.filter(r=>r.status==="active");
 const upcoming=rows.filter(r=>r.status==="pending"||r.status==="scheduled");
 const history=rows.filter(r=>r.status!=="active"&&r.status!=="pending"&&r.status!=="scheduled").sort((a,b)=>(b.endsAt?.getTime()??0)-(a.endsAt?.getTime()??0));
 return {active,upcoming,history};
}


export function commercialAccessDisplayStatus(grant: {startsAt:Date;endsAt:Date;revokedAt:Date|null;subscription:{startsAt:Date;revokedAt:Date|null;contract:{status:string}}}, now:Date):AccessDisplayStatus {
 if(grant.revokedAt||grant.subscription.revokedAt)return "revoked";
 if(grant.subscription.contract.status!=="FORMALIZED")return "inactive";
 const start=new Date(Math.max(grant.startsAt.getTime(),grant.subscription.startsAt.getTime()));
 if(grant.endsAt<=start)return "inactive";
 if(grant.endsAt<=now)return "expired";
 if(start>now)return "scheduled";
 return "active";
}
