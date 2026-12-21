import type { MedicationEntry, MedicationStatus } from "./clinical-medication-catalog";

export const medicationStatusLabels: Record<MedicationStatus,string>={
 not_synced:"Fonte não sincronizada",
 pending_review:"Pendente de revisão",
 in_review:"Em revisão",
 correction_required:"Correção necessária",
 document_approved:"Aprovação documental",
 clinical_homologated:"Homologada clinicamente",
 revoked:"Revogada"
};
export function normalizeMedicationSearch(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim()}
export function filterMedicationEntries(entries:readonly MedicationEntry[],filters:{query:string;category:string;route:string;status:string}){
 const words=normalizeMedicationSearch(filters.query).split(/\s+/).filter(Boolean);
 return entries.filter(entry=>{
  const search=normalizeMedicationSearch([entry.name,entry.category,entry.presentation,entry.route].filter(Boolean).join(" "));
  return words.every(word=>search.includes(word))&&(!filters.category||filters.category===entry.category)&&(!filters.route||filters.route===entry.route)&&(!filters.status||filters.status===entry.status);
 });
}
