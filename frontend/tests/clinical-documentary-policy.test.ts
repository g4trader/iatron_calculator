import assert from "node:assert/strict";
import {test} from "node:test";
import {canReadClinicalDocument,clinicalDocumentMode} from "../lib/clinical-documentary-policy";
test("explicit documentary development mode and strict default",()=>{
 assert.equal(clinicalDocumentMode("documentary"),"documentary");
 assert.equal(clinicalDocumentMode(undefined),"homologated");
 assert.equal(clinicalDocumentMode("unexpected"),"homologated");
});
test("documentary consultation retains review and withdrawal decisions",()=>{
 for(const state of ["pending_review","in_review","document_approved"]) {
  assert.equal(canReadClinicalDocument(state,"documentary"),true);
  assert.equal(canReadClinicalDocument(state,"homologated"),false);
 }
 for(const state of ["revoked","correction_required","not_synced","unknown"]){
  assert.equal(canReadClinicalDocument(state,"documentary"),false);
  assert.equal(canReadClinicalDocument(state,"homologated"),false);
 }
 assert.equal(canReadClinicalDocument("clinical_homologated","documentary"),true);
 assert.equal(canReadClinicalDocument("clinical_homologated","homologated"),true);
});
