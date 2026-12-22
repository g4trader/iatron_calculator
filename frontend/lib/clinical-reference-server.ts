import "server-only";
import {createHash} from "node:crypto";
import {prisma} from "@/lib/prisma";
import {getCurrentUser} from "@/lib/authz";
import {getClinicalProductEntitlement} from "@/lib/commercial-access";
import {getAdminCurrentUser,hasAdminPermission} from "@/lib/admin-permissions";
import rawManifest from "@/lib/clinical-reference-manifest.json";
import {canReadClinicalDocument,clinicalDocumentMode} from "@/lib/clinical-documentary-policy";
import {selectPediatricEmergency} from "@/lib/pediatric-emergency";
import type {PediatricEmergencyCard} from "@/lib/pediatric-emergency-types";
import type {ReferenceIndex,ReferenceKind,ReferencePayload,ReferenceView} from "@/lib/clinical-reference-types";

export const referenceManifest=rawManifest as ReferenceIndex[];
function canonical(x:unknown):string{
 if(x===null||typeof x!=="object")return JSON.stringify(x);
 if(Array.isArray(x))return "["+x.map(canonical).join(",")+"]";
 const obj=x as Record<string,unknown>;
 return "{"+Object.keys(obj).sort().map(k=>JSON.stringify(k)+":"+canonical(obj[k])).join(",")+"}";
}
export function exactReferencePayload(recordId:string,version:string,payload:unknown,sourceSha256?:string):ReferencePayload|null{
 const index=referenceManifest.find(x=>x.recordId===recordId&&x.version===version);
 if(!index||!payload||typeof payload!=="object"||Array.isArray(payload)||("sha256:"+createHash("sha256").update(canonical(payload)).digest("hex"))!==version)return null;
 const source=payload as ReferencePayload;
 if(source.kind!==index.kind||source.title!==index.title||source.sourceSha256!==index.sourceSha256||(sourceSha256&&sourceSha256!==index.sourceSha256))return null;
 if(source.kind==="infusion"&&(!source.fields||Object.keys(source.fields).length!==7))return null;
 if(source.kind==="emergency"&&(!Array.isArray(source.topics)||source.topics.length===0||source.topics.some(t=>!t.items?.length)))return null;
 return source;
}
export async function readReferenceRecords(kind?:ReferenceKind){
 const indices=referenceManifest.filter(x=>!kind||x.kind===kind);
 const keys=indices.map(({recordId,version})=>({recordId,version}));
 const [versions,reviews]=await Promise.all([
  prisma.clinicalSourceVersion.findMany({where:{OR:keys},select:{recordId:true,version:true,payload:true,sourceSha256:true}}),
  prisma.clinicalReviewEvent.findMany({where:{OR:keys},orderBy:[{reviewedAt:"desc"},{id:"desc"}],select:{recordId:true,version:true,state:true,reviewerId:true,reference:true,reviewedAt:true}})
 ]);
 return indices.map(index=>{
  const v=versions.find(x=>x.recordId===index.recordId&&x.version===index.version);
  const payload=exactReferencePayload(index.recordId,index.version,v?.payload,v?.sourceSha256);
  const review=reviews.find(x=>x.recordId===index.recordId&&x.version===index.version);
  const trusted=review?.reviewerId&&review.reference?.trim()&&review.reviewedAt.getTime()<=Date.now();
  const withdrawn=review?.state==="revoked"||review?.state==="correction_required";
  return {index,payload,status:payload?((withdrawn||trusted)?review!.state:"pending_review"):"not_synced"};
 });
}
async function hasReferenceAccess(kind:ReferenceKind):Promise<boolean>{
 const user=await getCurrentUser();
 if(!user)return false;
 const entitlement=await getClinicalProductEntitlement(user.id,kind==="infusion"?"soroterapia":"modelo-prescricao");
 if(!entitlement.hasAccess){
  const admin=await getAdminCurrentUser();
  if(!admin||!hasAdminPermission(admin,"admin.dashboard.view"))return false;
 }
 return true;
}
export async function loadPediatricEmergencyCatalog():Promise<PediatricEmergencyCard[]|null>{
 if(!await hasReferenceAccess("emergency"))return null;
 return selectPediatricEmergency(await readReferenceRecords("emergency"),clinicalDocumentMode(process.env.CLINICAL_DOCUMENT_ACCESS_MODE));
}
export async function loadReferenceCatalog(kind:"infusion"):Promise<ReferenceView[]|null>{
 if(!await hasReferenceAccess(kind))return null;
 const records=await readReferenceRecords(kind);
 return records.map(({index,payload,status})=>{
  const visible=canReadClinicalDocument(status,clinicalDocumentMode(process.env.CLINICAL_DOCUMENT_ACCESS_MODE));
  const result:ReferenceView={...index,status,imported:!!payload};
  if(payload?.kind==="infusion"){
   result.row=payload.row;
   if(visible)result.fields=payload.fields;
  }
  return result;
 });
}
