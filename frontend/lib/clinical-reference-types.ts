export type ReferenceKind = "infusion" | "emergency";
export type ReferenceItem={title:string;pages:number[];text:string};
export type ReferenceTopic={title:string;items:ReferenceItem[]};
export type ReferencePayload = {kind:"infusion";title:string;source:string;sourceSha256:string;row:number;fields:Record<string,string|null>} | {kind:"emergency";title:string;source:string;sourceSha256:string;pageStart:number;pageEnd:number;topics:ReferenceTopic[]};
export type ReferenceIndex = {recordId:string;version:string;kind:ReferenceKind;title:string;source:string;sourceSha256:string;pageStart?:number;pageEnd?:number};
export type ReferenceView = ReferenceIndex & {status:string;imported:boolean;fields?:Record<string,string|null>;topics?:ReferenceTopic[];row?:number};
export const referenceStatus:Record<string,string>={not_synced:"Importação pendente",pending_review:"Revisão pendente",in_review:"Em revisão",correction_required:"Correção necessária",document_approved:"Aprovada documentalmente",clinical_homologated:"Homologada clinicamente",revoked:"Revogada"};
export const referenceSearch=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR");
