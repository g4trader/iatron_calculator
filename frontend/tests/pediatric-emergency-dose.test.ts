import assert from "node:assert/strict";
import {test} from "node:test";
import {calculateManualEmergencyDose,validateEmergencyPatient,emergencyDoseBasisLabel,type ManualEmergencyDoseInput} from "../lib/pediatric-emergency-dose";
const input=(patch:Partial<ManualEmergencyDoseInput>={}):ManualEmergencyDoseInput=>({weightKg:"12,5",basis:"weight-dose",unit:"mg",amount:"3,2",administrations:"",concentration:"",maxPerDose:"",maxPerDay:"",...patch});
// Synthetic arithmetic fixtures; no drug name, therapeutic recommendation or patient record.
test("per-kg per-administration multiplication uses the selected unit, optional count and concentration",()=>{
 const r=calculateManualEmergencyDose(input({administrations:"3",concentration:"8"}));
 assert.deepEqual(r.perDose,{text:"40",approximate:false});assert.equal(r.perDay?.text,"120");assert.equal(r.volumeMl?.text,"5");assert.equal(r.unit,"mg");
});
test("daily versus per-dose bases never use the same arithmetic",()=>{
 const r=calculateManualEmergencyDose(input({basis:"weight-day",administrations:"2"}));
 assert.equal(r.perDay?.text,"40");assert.equal(r.perDose.text,"20");
 assert.throws(()=>calculateManualEmergencyDose(input({basis:"weight-day"})),/administrações/);
 assert.equal(calculateManualEmergencyDose(input({basis:"fixed-dose",unit:"jatos",amount:"4"})).perDose.text,"4");
 assert.equal(calculateManualEmergencyDose(input({basis:"fixed-day",amount:"54",administrations:"3"})).perDose.text,"18");
 assert.equal(emergencyDoseBasisLabel("weight-day","mg"),"mg/kg em 24 h");
});
test("exact decimal equality passes limit, excess blocks without capping",()=>{
 assert.equal(calculateManualEmergencyDose(input({weightKg:"3",amount:"0,1",maxPerDose:"0,3"})).perDose.text,"0,3");
 assert.throws(()=>calculateManualEmergencyDose(input({maxPerDose:"39,999999999"})),/excede/);
 assert.throws(()=>calculateManualEmergencyDose(input({administrations:"3",maxPerDay:"119,999999999"})),/excede/);
 assert.throws(()=>calculateManualEmergencyDose(input({maxPerDay:"120"})),/administrações/);
});
test("unprovided clinical parameters, incompatible units and invalid input fail closed",()=>{
 for(const patch of [{weightKg:"0"},{amount:"-2"},{amount:"NaN"},{weightKg:"1.2.3"},{amount:"1e3"},{unit:""},{unit:"unknown"},{basis:""},{administrations:"2,5"},{concentration:"0"},{unit:"jatos",concentration:"3"}])assert.throws(()=>calculateManualEmergencyDose(input(patch)));
 const r=calculateManualEmergencyDose(input());assert.equal(r.perDay,null);assert.equal(r.volumeMl,null);assert.equal(r.limitChecked,false);
});
test("nonterminating division is explicitly approximate, never rounded to clinical quantity",()=>{
 const r=calculateManualEmergencyDose(input({basis:"fixed-day",amount:"1",administrations:"3"}));assert.deepEqual(r.perDose,{text:"0,333333333333",approximate:true});
});
test("patient validation normalizes decimal weight without deriving a regimen from age",()=>{
 assert.deepEqual(validateEmergencyPatient("12.50","",""),{weightKg:"12,5",ageLabel:""});
 assert.equal(validateEmergencyPatient("8,2","0","3").ageLabel,"0 anos e 3 meses");
 assert.throws(()=>validateEmergencyPatient("0","",""));assert.throws(()=>validateEmergencyPatient("8","2","12"));assert.throws(()=>validateEmergencyPatient("8","3",""));
});
