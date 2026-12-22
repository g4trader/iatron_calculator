import {createHash} from "node:crypto";
import index from "@/lib/pediatric-emergency-index.json";
import type {ReferenceIndex,ReferencePayload} from "@/lib/clinical-reference-types";
import {canReadClinicalDocument,type ClinicalDocumentMode} from "@/lib/clinical-documentary-policy";
import type {PediatricEmergencyCard} from "@/lib/pediatric-emergency-types";

export type PediatricSelection = {id:string;category:string;condition:string;medication:string;recordId:string;version:string;spans:{offset:number;length:number;sha256:string;label:string}[]};
export const pediatricEmergencyIndex:readonly PediatricSelection[]=index;
type SourceRecord={index:ReferenceIndex;payload:ReferencePayload|null;status:string};

// A reviewed-for-scope selection, not a clinical approval. Never derive pediatric doses from adult text.
// The server checks the pinned source version and every excerpt digest. Changed/missing/revoked
// records fail closed; only the explicit student DTO reaches the client.
export function selectPediatricEmergency(records:readonly SourceRecord[],mode:ClinicalDocumentMode,selections:readonly PediatricSelection[]=pediatricEmergencyIndex):PediatricEmergencyCard[]{
 const byId=new Map(records.map(record=>[record.index.recordId,record]));
 const result:PediatricEmergencyCard[]=[];
 for(const entry of selections){
  const record=byId.get(entry.recordId);
  if(!record||record.index.version!==entry.version||record.payload?.kind!=="emergency"||!canReadClinicalDocument(record.status,mode))continue;
  const lines=record.payload.topics.flatMap(topic=>topic.items.flatMap(item=>item.text.split("\n").filter(Boolean)));
  const content:PediatricEmergencyCard["content"]=[];
  for(const span of entry.spans){
   if(!Number.isSafeInteger(span.offset)||!Number.isSafeInteger(span.length)||span.offset<0||span.length<1||span.offset+span.length>lines.length)break;
   const selected=lines.slice(span.offset,span.offset+span.length).join("\n");
   if(createHash("sha256").update(selected).digest("hex")!==span.sha256||/\badult[oa]s?\b|\bgestantes?\b|\bpág(?:ina|\.)/iu.test(selected))break;
   // Remove only the duplicated generic label; preserve all medication values, units and qualifiers.
   const text=selected.replace(/\s+/g," ").trim().replace(/^Dose pediátrica:\s*/iu,"");
   if(!text)break;
   content.push({label:span.label,text});
  }
  if(content.length!==entry.spans.length||!content.length)continue;
  result.push({id:entry.id,category:entry.category,condition:entry.condition,medication:entry.medication,content});
 }
 return result;
}
