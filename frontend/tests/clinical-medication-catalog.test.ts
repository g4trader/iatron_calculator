import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { clinicalCatalog } from "../lib/clinical-catalog";
import { medicationSourceFingerprints } from "../lib/clinical-medication-source";
import { exactMedicationFields, medicationCatalogEntry, medicationFields, type MedicationFields, type MedicationReview } from "../lib/clinical-medication-catalog";
import { filterMedicationEntries } from "../lib/clinical-medication-filters";

const record={row:2,name:"Medicação fictícia",category:"Categoria de teste"};
const fields=Object.fromEntries(medicationFields.map(key=>[key,"campo de teste"])) as MedicationFields;
fields.Medicamento=record.name;fields.Categoria=record.category;fields.Via="Via fictícia";
const canonical=JSON.stringify(Object.fromEntries(Object.keys(fields).sort().map(key=>[key,fields[key as keyof MedicationFields]])));
const fingerprint=createHash("sha256").update(canonical).digest("hex");
const source={recordId:"2",version:"sha256:"+"a".repeat(64),payload:{sheet:"Fichas",row:2,fields}};
const review:MedicationReview={recordId:"2",version:source.version,state:"clinical_homologated",reviewerId:"reviewer",reference:"reference",reviewedAt:new Date("2026-01-01T00:00:00Z")};

test("all 69 source identities have an exact fingerprint",()=>{
 assert.equal(clinicalCatalog.length,69);
 assert.equal(Object.keys(medicationSourceFingerprints).length,69);
 for(const item of clinicalCatalog)assert.match(medicationSourceFingerprints[item.row],/^[0-9a-f]{64}$/);
});
test("catalog accepts only complete matching source records",()=>{
 assert.deepEqual(exactMedicationFields(record,source,fingerprint),fields);
 assert.equal(exactMedicationFields(record,source,"0".repeat(64)),null);
 assert.equal(exactMedicationFields(record,{...source,recordId:"3"},fingerprint),null);
 assert.equal(exactMedicationFields(record,{...source,payload:{...source.payload,fields:{...fields,"Dose habitual":"modified"}}},fingerprint),null);
});
test("pending, revoked, mismatched and documentary-only decisions never expose dose fields",()=>{
 for(const state of ["pending_review","in_review","correction_required","document_approved","revoked","approved"]){
  const entry=medicationCatalogEntry(record,source,fields,{...review,state});
  assert.equal(entry.fields,null);
  assert.equal(entry.presentation,fields.Apresentação);
 }
 assert.equal(medicationCatalogEntry(record,source,fields,{...review,version:"sha256:"+"b".repeat(64)}).fields,null);
 assert.equal(medicationCatalogEntry(record,source,fields,{...review,reference:""}).fields,null);
 assert.equal(medicationCatalogEntry(record,null,null,null).status,"not_synced");
});
test("only complete exact clinical homologation shows documentary fields",()=>{
 const entry=medicationCatalogEntry(record,source,fields,review);
 assert.equal(entry.status,"clinical_homologated");
 assert.deepEqual(entry.fields,fields);
});
test("filters combine name, category, route and status without accent sensitivity",()=>{
 const entry=medicationCatalogEntry(record,source,fields,review);
 const filters={query:"medicacao ficticia",category:record.category,route:"Via fictícia",status:"clinical_homologated"};
 assert.equal(filterMedicationEntries([entry],filters).length,1);
 assert.equal(filterMedicationEntries([entry],{...filters,route:"outro"}).length,0);
 assert.equal(filterMedicationEntries([entry],{...filters,status:"revoked"}).length,0);
});

test("documentary development access exposes source details but never fabricates approval",()=>{
 for(const state of ["pending_review","in_review","document_approved"]){
  const entry=medicationCatalogEntry(record,source,fields,{...review,state},"documentary");
  assert.equal(entry.status,state);
  assert.deepEqual(entry.fields,fields);
 }
 assert.equal(medicationCatalogEntry(record,source,fields,null,"documentary").status,"pending_review");
 for(const state of ["revoked","correction_required"]){
  assert.equal(medicationCatalogEntry(record,source,fields,{...review,state},"documentary").fields,null);
 }
 assert.equal(medicationCatalogEntry(record,null,null,null,"documentary").fields,null);
});
