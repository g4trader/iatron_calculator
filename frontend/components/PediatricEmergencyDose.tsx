"use client";
import {useState,type FormEvent} from "react";
import {Calculator,ChevronDown,Scale,Info,AlertTriangle,ArrowUpRight,RotateCcw} from "lucide-react";
import {calculateManualEmergencyDose,validateEmergencyPatient,emergencyDoseUnits,emergencyDoseBasisLabel,canCalculateVolume,type EmergencyPatient,type ManualEmergencyDoseResult,type DoseNumber} from "@/lib/pediatric-emergency-dose";
import styles from "./PediatricEmergencyDose.module.css";

type PatientDraft={weight:string;years:string;months:string};
const blankPatient:PatientDraft={weight:"",years:"",months:""};
const bases=[{value:"weight-dose",label:"Por kg, por administração"},{value:"weight-day",label:"Por kg, total em 24 h"},{value:"fixed-dose",label:"Dose fixa por administração"},{value:"fixed-day",label:"Dose fixa total em 24 h"}];
const initial={basis:"",unit:"",amount:"",administrations:"",concentration:"",maxPerDose:"",maxPerDay:""};
function errorMessage(error:unknown){return error instanceof Error?error.message:"Não foi possível calcular. Confira os parâmetros.";}
function showNumber(value:DoseNumber){return (value.approximate?"≈ ":"")+value.text;}
function displayUnit(value:string){return value==="jatos"?"jatos (puffs)":value;}
export function EmergencyPatientForm({patient,onApply}:{patient:EmergencyPatient|null;onApply:(patient:EmergencyPatient|null)=>void}){
 const [draft,setDraft]=useState<PatientDraft>(blankPatient);
 const [error,setError]=useState("");
 function update(key:keyof PatientDraft,value:string){setDraft(prev=>({...prev,[key]:value}));setError("");onApply(null);}
 function reset(){setDraft(blankPatient);setError("");onApply(null);}
 function apply(event:FormEvent<HTMLFormElement>){event.preventDefault();setError("");try{onApply(validateEmergencyPatient(draft.weight,draft.years,draft.months));}catch(e){onApply(null);setError(errorMessage(e));}}
 return <section id="pediatric-emergency-patient" className={styles.patient} aria-labelledby="ped-patient-title">
  <header className={styles.patientHeader}><div className={styles.patientIcon}><Scale size={23} aria-hidden="true"/></div><div><h2 id="ped-patient-title">Dados do paciente</h2><p>Informe uma vez para calcular em qualquer ficha.</p></div></header>
  <form onSubmit={apply} className={styles.patientForm} autoComplete="off">
   <label className={styles.field}>Peso (kg) <input type="text" inputMode="decimal" value={draft.weight} required placeholder="Peso atual" onChange={e=>update("weight",e.target.value)} aria-describedby="ped-patient-note"/></label>
   <div className={styles.ageFields}>
    <span className={styles.fieldCaption}>Idade (opcional, apenas para conferência)</span>
    <div className={styles.twoFields}><label className={styles.field}>Anos<input type="text" inputMode="numeric" placeholder="Anos" maxLength={2} value={draft.years} onChange={e=>update("years",e.target.value)}/></label><label className={styles.field}>Meses<input type="text" inputMode="numeric" placeholder="Meses" maxLength={2} value={draft.months} onChange={e=>update("months",e.target.value)}/></label></div>
   </div>
   <div className={styles.patientActions}><button className={styles.primary} type="submit">{patient?"Atualizar dados":"Aplicar dados"}</button><button className={styles.secondary} type="button" onClick={reset}><RotateCcw size={16} aria-hidden="true"/>Novo paciente</button></div>
   {error&&<p className={styles.error} role="alert"><AlertTriangle size={17} aria-hidden="true"/>{error}</p>}
   {patient&&<div className={styles.applied} role="status"><strong>{patient.weightKg} kg</strong>{patient.ageLabel&&<span>{patient.ageLabel}</span>}<span>Dados aplicados</span></div>}
   <p id="ped-patient-note" className={styles.smallNote}>Use peso em quilogramas, sem separadores de milhar. Nenhuma identificação ou dado deste formulário é gravado.</p>
  </form>
 </section>;
}
function DoseOutput({result}:{result:ManualEmergencyDoseResult}){
 const items=[{label:"Dose por administração",value:result.perDose,unit:displayUnit(result.unit)},...(result.perDay?[{label:"Total em 24 horas",value:result.perDay,unit:displayUnit(result.unit)}]:[]),...(result.volumeMl?[{label:"Volume por administração",value:result.volumeMl,unit:"mL"}]:[])];
 const approximate=items.some(item=>item.value.approximate);
 const weighted=result.basis==="weight-dose"||result.basis==="weight-day";
 const equation=(weighted?showNumber(result.weight)+" kg × ":"")+showNumber(result.amount)+" "+emergencyDoseBasisLabel(result.basis,result.unit)+(result.administrations?" · "+result.administrations+" administrações iguais em 24 h":"");
 return <section className={styles.result} aria-live="polite" aria-label="Resultado matemático">
  <h4>Resultado matemático</h4><div className={styles.metrics}>{items.map(item=><div className={styles.metric} key={item.label}><span>{item.label}</span><strong>{showNumber(item.value)} <small>{item.unit}</small></strong></div>)}</div>
  <p className={styles.calculationLine}>{equation}{result.concentration&&" · "+showNumber(result.concentration)+" "+result.unit+"/mL"}</p>
  <p className={styles.smallNote}>{approximate?"≈ indica representação decimal aproximada, sem ajuste para uma dose administrável. ":""}{result.maxDoseChecked?"Limite informado por administração verificado. ":"Limite por administração não informado. "}{result.maxDayChecked?"Limite informado em 24 h verificado. ":"Limite em 24 h não informado. "}Conferência matemática não equivale a validação clínica.</p>
 </section>;
}
function DoseForm({patient,medication}:{patient:EmergencyPatient;medication:string}){
 const [draft,setDraft]=useState(initial);
 const [result,setResult]=useState<ManualEmergencyDoseResult|null>(null);
 const [error,setError]=useState("");
 const [advanced,setAdvanced]=useState(false);
 function update(key:keyof typeof initial,value:string){
  // A unit or basis change must never reinterpret a previously entered number.
  setDraft(prev=>key==="unit"?{...initial,basis:prev.basis,unit:value}:key==="basis"?{...initial,unit:prev.unit,basis:value}:{...prev,[key]:value});
  setResult(null);setError("");
 }
 const daily=draft.basis==="weight-day"||draft.basis==="fixed-day";
 const doseLabel=emergencyDoseBasisLabel(draft.basis,draft.unit);
 function calculate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError("");setResult(null);
  try{setResult(calculateManualEmergencyDose({...draft,weightKg:patient.weightKg}));}catch(e){setError(errorMessage(e));}
 }
 function reset(){setDraft(initial);setResult(null);setError("");setAdvanced(false);}
 return <form className={styles.doseForm} onSubmit={calculate} autoComplete="off" aria-label={"Cálculo matemático de "+medication}>
  <div className={styles.calculatorContext}><span>Peso aplicado</span><strong>{patient.weightKg} kg</strong>{patient.ageLabel&&<span>{patient.ageLabel}</span>}</div>
  <p className={styles.smallNote}>Defina a posologia e a unidade após conferência clínica. A ficha não preenche doses automaticamente.</p>
  <label className={styles.field}>Base da posologia<select required value={draft.basis} onChange={e=>update("basis",e.target.value)}><option value="">Selecione</option>{bases.map(b=><option value={b.value} key={b.value}>{b.label}</option>)}</select></label>
  <div className={styles.twoFields}>
   <label className={styles.field}>Unidade<select required value={draft.unit} onChange={e=>update("unit",e.target.value)}><option value="">Selecione</option>{emergencyDoseUnits.map(u=><option key={u} value={u}>{displayUnit(u)}</option>)}</select></label>
   <label className={styles.field}>Posologia informada<input required type="text" inputMode="decimal" placeholder={doseLabel} value={draft.amount} onChange={e=>update("amount",e.target.value)}/></label>
  </div>
  {draft.basis&&draft.unit&&<p className={styles.unitHint}>Unidade do valor: <strong>{doseLabel}</strong></p>}
  <label className={styles.field}>Administrações iguais em 24 h {daily?"":"(opcional)"}<input type="text" inputMode="numeric" required={daily} value={draft.administrations} placeholder="Quantidade de administrações" onChange={e=>update("administrations",e.target.value)}/></label>
  <button type="button" className={styles.advancedButton} aria-expanded={advanced} onClick={()=>setAdvanced(v=>!v)}>Limites e apresentação <ChevronDown size={17} className={advanced?styles.rotated:undefined} aria-hidden="true"/></button>
  {advanced&&<div className={styles.advancedFields}>
   <label className={styles.field}>Limite por administração {draft.unit?"("+draft.unit+")":""}<input type="text" inputMode="decimal" placeholder="Opcional" value={draft.maxPerDose} onChange={e=>update("maxPerDose",e.target.value)}/></label>
   <label className={styles.field}>Limite em 24 h {draft.unit?"("+draft.unit+")":""}<input type="text" inputMode="decimal" placeholder="Opcional" value={draft.maxPerDay} onChange={e=>update("maxPerDay",e.target.value)}/></label>
   {canCalculateVolume(draft.unit)&&<label className={styles.field}>Concentração da apresentação ({draft.unit}/mL)<input type="text" inputMode="decimal" placeholder="Opcional para calcular volume" value={draft.concentration} onChange={e=>update("concentration",e.target.value)}/></label>}
   <p className={styles.smallNote}>Informe os limites e a concentração aplicáveis à apresentação e à via selecionadas pelo profissional, na mesma unidade da dose. O resultado não é reduzido automaticamente quando excede um limite.</p>
  </div>}
  {!advanced&&(draft.maxPerDose||draft.maxPerDay||draft.concentration)&&<p className={styles.smallNote}>Limites ou concentração informados continuam incluídos no cálculo.</p>}
  <div className={styles.doseActions}><button className={styles.primary} type="submit"><Calculator size={17} aria-hidden="true"/>Calcular</button><button className={styles.secondary} type="button" onClick={reset}>Limpar</button></div>
  {error&&<p className={styles.error} role="alert"><AlertTriangle size={17} aria-hidden="true"/>{error}</p>}
  {result&&<DoseOutput result={result}/>}
 </form>;
}
export function EmergencyDosePanel({patient,medication}:{patient:EmergencyPatient|null;medication:string}){
 const [open,setOpen]=useState(false);
 return <section className={styles.dosePanel}>
  <button className={styles.panelToggle} type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Calculator size={19} aria-hidden="true"/><span>Calcular dose</span>{patient&&<small>{patient.weightKg} kg</small>}<ChevronDown size={18} className={open?styles.rotated:undefined} aria-hidden="true"/></button>
  {open&&(patient?<DoseForm key={patient.weightKg+"|"+patient.ageLabel} patient={patient} medication={medication}/>:<div className={styles.needPatient}><Info size={18} aria-hidden="true"/><div>Preencha e aplique o peso do paciente antes de calcular.<a href="#pediatric-emergency-patient">Informar dados <ArrowUpRight size={15} aria-hidden="true"/></a></div></div>)}
 </section>;
}
