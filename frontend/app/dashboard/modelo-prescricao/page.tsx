import {ProductAccessGate} from "@/components/ProductAccessGate";
import {CalculatorShell} from "@/components/CalculatorShell";
import {ClinicalReferenceCatalog} from "@/components/ClinicalReferenceCatalog";
export const dynamic="force-dynamic";
export default function Page(){return <ProductAccessGate active="prescription"><CalculatorShell active="prescription"><ClinicalReferenceCatalog kind="emergency"/></CalculatorShell></ProductAccessGate>}
