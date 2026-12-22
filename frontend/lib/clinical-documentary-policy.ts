// Read-only access to source documents is independent of clinical approval.
// Default to the homologated-only policy unless the server explicitly selects documentary mode.
export type ClinicalDocumentMode = "homologated" | "documentary";
export function clinicalDocumentMode(value: string | undefined): ClinicalDocumentMode {
 return value==="documentary" ? "documentary" : "homologated";
}
export function canReadClinicalDocument(status:string, mode:ClinicalDocumentMode):boolean {
 if(status==="clinical_homologated")return true;
 return mode==="documentary" && ["pending_review","in_review","document_approved"].includes(status);
}
