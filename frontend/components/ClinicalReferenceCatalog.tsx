import {loadReferenceCatalog,loadPediatricEmergencyCatalog} from "@/lib/clinical-reference-server";
import type {ReferenceKind} from "@/lib/clinical-reference-types";
import {ClinicalReferenceView} from "@/components/ClinicalReferenceView";
import {PediatricEmergencyView} from "@/components/PediatricEmergencyView";

const inactive=<section className="panel"><h2>Acesso não ativo</h2><p>É necessária uma licença clínica válida.</p></section>;
export async function ClinicalReferenceCatalog({kind}:{kind:ReferenceKind}){
 if(kind==="emergency"){
  const records=await loadPediatricEmergencyCatalog();
  return records?<PediatricEmergencyView records={records}/>:inactive;
 }
 const records=await loadReferenceCatalog("infusion");
 return records?<ClinicalReferenceView kind="infusion" records={records}/>:inactive;
}
