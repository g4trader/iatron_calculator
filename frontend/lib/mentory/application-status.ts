export const applicationStatuses=['NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED','ENROLLED','REJECTED','WITHDRAWN'] as const;
export type ApplicationStatus=typeof applicationStatuses[number];
export const applicationLabels:Record<ApplicationStatus,string>={NEW:'Nova candidatura',IN_REVIEW:'Em avaliação',INTERVIEW:'Entrevista',NEGOTIATION:'Em negociação',APPROVED:'Aprovado',ENROLLED:'Matriculado',REJECTED:'Recusado',WITHDRAWN:'Desistente'};
const transitions:Record<ApplicationStatus,readonly ApplicationStatus[]>={NEW:['IN_REVIEW','WITHDRAWN'],IN_REVIEW:['INTERVIEW','NEGOTIATION','APPROVED','REJECTED','WITHDRAWN'],INTERVIEW:['IN_REVIEW','NEGOTIATION','APPROVED','REJECTED','WITHDRAWN'],NEGOTIATION:['IN_REVIEW','APPROVED','REJECTED','WITHDRAWN'],APPROVED:['NEGOTIATION','ENROLLED','WITHDRAWN'],ENROLLED:[],REJECTED:[],WITHDRAWN:[]};
export function isApplicationStatus(value:unknown):value is ApplicationStatus{return typeof value==='string'&&(applicationStatuses as readonly string[]).includes(value);}
export function allowedApplicationTransitions(status:unknown):readonly ApplicationStatus[]{return isApplicationStatus(status)?transitions[status]:[];}
export function canTransitionApplication(from:unknown,to:unknown,verifiedEnrollment=false):boolean{return isApplicationStatus(to)&&allowedApplicationTransitions(from).includes(to)&&(to!=='ENROLLED'||verifiedEnrollment===true);}
