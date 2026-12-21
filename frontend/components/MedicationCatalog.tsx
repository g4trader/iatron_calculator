import { loadMedicationCatalog } from "@/lib/clinical-medication-catalog-server";
import { MedicationCatalogView } from "@/components/MedicationCatalogView";

export async function MedicationCatalog() {
  const entries=await loadMedicationCatalog();
  if(!entries)return <section className="panel clinical-card"><h2>Acesso não ativo</h2><p>É necessária uma licença clínica válida para consultar o catálogo.</p></section>;
  return <MedicationCatalogView entries={entries}/>;
}
