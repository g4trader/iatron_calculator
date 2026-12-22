import { createHash } from "node:crypto";
import {canReadClinicalDocument,type ClinicalDocumentMode} from "./clinical-documentary-policy";

export const medicationFields = ["Categoria", "Medicamento", "Apresentação", "Dose habitual", "Intervalo", "Dose máxima", "Via", "Preparo/Diluição", "Macete (fator)", "Alertas/Restrições", "Fonte"] as const;
export type MedicationField = typeof medicationFields[number];
export type MedicationFields = Record<MedicationField,string|null>;
export type MedicationStatus = "not_synced" | "pending_review" | "in_review" | "correction_required" | "document_approved" | "clinical_homologated" | "revoked";
export type MedicationRecord = { row:number; name:string; category:string };
export type MedicationSource = { recordId:string; version:string; payload:unknown };
export type MedicationReview = { recordId:string; version:string; state:string; reviewerId:string; reference:string; reviewedAt:Date };
export type MedicationEntry = MedicationRecord & {
  status:MedicationStatus;
  presentation:string|null;
  route:string|null;
  source:string|null;
  fields:MedicationFields|null;
};

export function exactMedicationFields(record: MedicationRecord, source: MedicationSource, expectedFingerprint: string): MedicationFields|null {
  if (source.recordId!==String(record.row) || !/^sha256:[0-9a-f]{64}$/.test(source.version) || !source.payload || typeof source.payload!=="object" || Array.isArray(source.payload)) return null;
  const payload = source.payload as Record<string, unknown>;
  if (payload.sheet!=="Fichas" || payload.row!==record.row || !payload.fields || typeof payload.fields!=="object" || Array.isArray(payload.fields)) return null;
  const fields=payload.fields as Record<string, unknown>;
  if (Object.keys(fields).length!==medicationFields.length || medicationFields.some(key=>!Object.prototype.hasOwnProperty.call(fields,key)||(typeof fields[key]!=="string"&&fields[key]!==null))) return null;
  if (fields.Medicamento!==record.name || fields.Categoria!==record.category) return null;
  const sorted=Object.fromEntries(Object.keys(fields).sort().map(key=>[key,fields[key]]));
  const fingerprint=createHash("sha256").update(JSON.stringify(sorted)).digest("hex");
  return fingerprint===expectedFingerprint ? fields as MedicationFields : null;
}

export function medicationCatalogEntry(record: MedicationRecord, source: MedicationSource|null, fields: MedicationFields|null, review:MedicationReview|null,mode:ClinicalDocumentMode="homologated"): MedicationEntry {
  if (!source || !fields) return {...record,status:"not_synced",presentation:null,route:null,source:null,fields:null};
  const exactReview=review && review.recordId===source.recordId && review.version===source.version ? review : null;
  const states:MedicationStatus[]=["pending_review","in_review","correction_required","document_approved","clinical_homologated","revoked"];
  let status=states.includes(exactReview?.state as MedicationStatus)?exactReview!.state as MedicationStatus:"pending_review";
  // Authentic review metadata is preserved; documentary availability does not confer clinical approval.
  const confirmed = status==="clinical_homologated" && !!exactReview?.reviewerId.trim() && !!exactReview.reference.trim() && Number.isFinite(exactReview.reviewedAt.getTime()) && exactReview.reviewedAt.getTime()<=Date.now();
  if (status==="clinical_homologated" && !confirmed) status="pending_review";
  return {...record,status,presentation:fields["Apresentação"],route:fields.Via,source:fields.Fonte,fields:canReadClinicalDocument(status,mode)?fields:null};
}
