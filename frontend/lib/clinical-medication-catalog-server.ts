import "server-only";
import { prisma } from "@/lib/prisma";
import { getClinicalProductEntitlement } from "@/lib/commercial-access";
import { getCurrentUser } from "@/lib/authz";
import { getAdminCurrentUser, hasAdminPermission } from "@/lib/admin-permissions";
import { clinicalCatalog } from "@/lib/clinical-catalog";
import {clinicalDocumentMode} from "@/lib/clinical-documentary-policy";
import { medicationSourceFingerprints } from "@/lib/clinical-medication-source";
import { exactMedicationFields, medicationCatalogEntry, type MedicationFields, type MedicationEntry, type MedicationSource } from "@/lib/clinical-medication-catalog";

export async function loadMedicationCatalog():Promise<MedicationEntry[]|null>{
 const user=await getCurrentUser();
 if(!user)return null;
 const entitlement=await getClinicalProductEntitlement(user.id,"doses-medicacoes");
 if(!entitlement.hasAccess){
  const admin=await getAdminCurrentUser();
  if(!admin||!hasAdminPermission(admin,"admin.dashboard.view"))return null;
 }
 const recordIds=clinicalCatalog.map(item=>String(item.row));
 const versions=await prisma.clinicalSourceVersion.findMany({
  where:{recordId:{in:recordIds}},
  orderBy:[{importedAt:"desc"},{version:"desc"}],
  select:{recordId:true,version:true,payload:true}
 });
 const byRecord=new Map<string,{source:MedicationSource;fields:MedicationFields}>();
 const seen=new Set<string>();
 for(const source of versions){
  if(seen.has(source.recordId))continue;
  const record=clinicalCatalog.find(item=>String(item.row)===source.recordId);
  if(!record)continue;
  const fields=exactMedicationFields(record,source,medicationSourceFingerprints[record.row]);
  if(fields){seen.add(source.recordId);byRecord.set(source.recordId,{source,fields});}
 }
 // Query decision records only for the matching, exact source versions.
 const decisionKeys=Array.from(byRecord.values()).map(({source})=>({recordId:source.recordId,version:source.version}));
 const reviews=decisionKeys.length?await prisma.clinicalReviewEvent.findMany({
  where:{OR:decisionKeys},
  orderBy:[{reviewedAt:"desc"},{id:"desc"}],
  select:{recordId:true,version:true,state:true,reviewerId:true,reference:true,reviewedAt:true}
 }):[];
 const latest=new Map<string,typeof reviews[number]>();
 for(const review of reviews){
  const key=review.recordId+":"+review.version;
  if(!latest.has(key))latest.set(key,review);
 }
 return clinicalCatalog.map(record=>{
  const item=byRecord.get(String(record.row));
  return medicationCatalogEntry(record,item?.source??null,item?.fields??null,item?latest.get(item.source.recordId+":"+item.source.version)??null:null,clinicalDocumentMode(process.env.CLINICAL_DOCUMENT_ACCESS_MODE));
 });
}
