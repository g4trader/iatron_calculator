import {ProductAccessGate} from "@/components/ProductAccessGate";
import {CalculatorShell} from "@/components/CalculatorShell";
import {MedicationCatalog} from "@/components/MedicationCatalog";
export default function Page(){return <ProductAccessGate active="doses"><CalculatorShell active="doses"><MedicationCatalog/></CalculatorShell></ProductAccessGate>}
