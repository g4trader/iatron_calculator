import type { CalculationRequest, PcrCalculationResponse } from "../types/calculations";
export function matchesPcrInput(input: CalculationRequest, values: CalculationRequest): boolean {
 return Number.isFinite(values.pesoKg) && values.pesoKg > 0 && Number.isInteger(values.idadeAnos) && values.idadeAnos >= 0 && Number.isInteger(values.idadeMeses) && values.idadeMeses >= 0 && values.idadeMeses <= 11 && input.pesoKg === values.pesoKg && input.idadeAnos === values.idadeAnos && input.idadeMeses === values.idadeMeses;
}
export function currentPcrResult(result: PcrCalculationResponse | null, values: CalculationRequest, pending: boolean, error: string | null): PcrCalculationResponse | null {
 return !pending && !error && result && matchesPcrInput(result.input, values) ? result : null;
}
