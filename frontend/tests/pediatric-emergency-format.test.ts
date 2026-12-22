import assert from "node:assert/strict";
import {test} from "node:test";
import {formatMedicationText} from "../lib/pediatric-emergency-format";

const norm=(value:string)=>value.replace(/\s+/g,"");
function assertLossless(text:string){
 const result=formatMedicationText(text);
 assert.equal(norm(result.map(section=>section.heading+section.rows.map(row=>row.condition+row.body).join("")).join("")),norm(text));
 for(const section of result)for(const row of section.rows)assert.equal(row.lead+row.tail,row.body);
 return result;
}
test("explicit administration sections retain their own bands and notes",()=>{
 // Synthetic presentation fixture: not a prescription or clinical value.
 const text="Inalação com espaçador: < 12kg: 123 a 456 puffs (789 mcg/puff) a cada 90 minutos. > 12kg: 987 puffs. Após a primeira hora, texto de teste. Nebulização: < 12kg: 333 mg por nebulização. > 12kg: 444 mg.";
 const result=assertLossless(text);
 assert.deepEqual(result.map(s=>s.heading),["Inalação com espaçador:","Nebulização:"]);
 assert.deepEqual(result[0].rows.map(r=>r.condition),["< 12kg:","> 12kg:",""]);
 assert.equal(result[0].rows[0].lead,"123 a 456 puffs (789 mcg/puff)");
 assert.equal(result[0].rows[0].tail," a cada 90 minutos.");
 assert.equal(result[0].rows[2].kind,"note");
 assert.deepEqual(result[1].rows.map(r=>r.condition),["< 12kg:","> 12kg:"]);
});
test("adjacent weight bands and shared interval are not silently reassigned",()=>{
 const result=assertLossless("<12kg: 123 mcg (456 mL) por dose >12kg: 987 mcg (654 mL) por dose. A cada 999 minutos na primeira hora, depois a cada 888 horas.");
 assert.equal(result[0].rows.length,3);
 assert.equal(result[0].rows[0].condition,"<12kg:");
 assert.equal(result[0].rows[1].condition,">12kg:");
 assert.equal(result[0].rows[2].kind,"note");
});
test("dose units, limits, decimals, age bands and inline qualifiers are preserved",()=>{
 for(const text of [
  "1 a 6 anos: 123,5 mg/kg/dose a cada 99 horas. 7 a 11 anos: 987 mg/dose a cada 88 horas.",
  "123,4 a 456,7 mg/kg/dia, divididos em duas doses (limite informado). Dose máxima: 999 mg/dia.",
  "Menores de 27 kg: 123.000 UI; Maiores de 27 kg: 987.000 UI.",
  "Maiores de 2 anos e peso inferior a 30 kg: 123 mg/dia. Com mais de 30kg: 456 mg/dia.",
  "Definição: Glicemia > valor informado. Cetonemia ou cetonúria. Classificação: Leve: exemplo. Moderada: exemplo. Grave: exemplo.",
  "Texto sem dose ou modalidade explicitamente identificável. Em caso de condições simultâneas, conservar a expressão completa.",
  "123 mg/kg se a condição citada estiver presente, até o máximo de 456 mg."
 ])assertLossless(text);
 assert.equal(assertLossless("123 mg/kg se a condição citada estiver presente, até o máximo de 456 mg.")[0].rows.length,1);
});
