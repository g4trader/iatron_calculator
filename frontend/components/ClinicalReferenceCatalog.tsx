import {loadReferenceCatalog} from "@/lib/clinical-reference-server";
import type {ReferenceKind} from "@/lib/clinical-reference-types";
import {ClinicalReferenceView} from "@/components/ClinicalReferenceView";
export async function ClinicalReferenceCatalog({kind}:{kind:ReferenceKind}){
 const records=await loadReferenceCatalog(kind);
 if(!records)return <section className="panel"><h2>Acesso não ativo</h2><p>É necessária uma licença clínica válida.</p></section>;
 return <ClinicalReferenceView kind={kind} records={records}/>;
}