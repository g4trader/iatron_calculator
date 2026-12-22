"use client";
import {useMemo,useState} from "react";
import {Activity,BookOpen,ChevronDown,HeartPulse,Info,Search,ShieldCheck,X} from "lucide-react";
import {referenceSearch} from "@/lib/clinical-reference-types";
import type {PediatricEmergencyCard} from "@/lib/pediatric-emergency-types";
import {formatMedicationText} from "@/lib/pediatric-emergency-format";
import {EmergencyPatientForm,EmergencyDosePanel} from "./PediatricEmergencyDose";
import type {EmergencyPatient} from "@/lib/pediatric-emergency-dose";
import styles from "./PediatricEmergencyView.module.css";

const categoryOrder=["Cardiovascular","Respiratório","Neurologia","Otorrinolaringologia","Gastrointestinal","Endócrino e metabólico","Hematologia","Geniturinário","Infectologia","Dermatologia","Alergia e imunologia","Antimicrobianos","Analgésicos"];
const normalize=referenceSearch;
const countLabel=(count:number)=>count+" "+(count===1?"ficha":"fichas");
function groupBy<T>(items:T[],key:(item:T)=>string){
 const grouped=new Map<string,T[]>();
 for(const item of items){const value=key(item);if(!grouped.has(value))grouped.set(value,[]);grouped.get(value)!.push(item);}
 return grouped;
}
function MedicationContent({label,text}:{label:string;text:string}){
 const sections=formatMedicationText(text);
 return <section className={styles.block}>
  <h4 className={styles.blockHeading}>{label}</h4>
  <div className={styles.regimens}>
   {sections.map((section,i)=><div key={i} className={styles.regimen} data-titled={!!section.heading}>
    {section.heading&&<h5 className={styles.regimenHeading}>{section.heading}</h5>}
    <div className={styles.regimenRows}>
     {section.rows.map((row,j)=>{
      const separateTiming=!!row.lead&&/^\s+(?:a cada|por\b|dividid|em\s+\d)/i.test(row.tail);
      if(row.kind==="note")return <div key={j} className={styles.clinicalNote}><Info size={16} aria-hidden="true"/><p>{row.body}</p></div>;
      return <div key={j} className={styles.regimenRow} data-conditioned={!!row.condition}>
       {row.condition&&<div className={styles.regimenCondition}>{row.condition}</div>}
       <p className={styles.regimenBody}>{row.lead?<><strong className={styles.doseValue}>{row.lead}</strong><span className={separateTiming?styles.doseTiming:styles.doseRemainder}>{row.tail}</span></>:row.body}</p>
      </div>;
     })}
    </div>
   </div>)}
  </div>
 </section>;
}
export function PediatricEmergencyView({records}:{records:PediatricEmergencyCard[]}){
 const [patient,setPatient]=useState<EmergencyPatient|null>(null);
 const [query,setQuery]=useState("");
 const [category,setCategory]=useState("");
 const [openOverrides,setOpenOverrides]=useState<Record<string,boolean>>({});
 const [openCards,setOpenCards]=useState<string[]>([]);
 const categories=useMemo(()=>categoryOrder.filter(category=>records.some(r=>r.category===category)),[records]);
 const terms=normalize(query.trim()).split(/\s+/).filter(Boolean);
 const visible=records.filter(record=>(!category||record.category===category)&&terms.every(term=>normalize([record.category,record.condition,record.medication,...record.content.map(value=>value.text)].join(" ")).includes(term)));
 const grouped=groupBy(visible,r=>r.category);
 const searching=terms.length>0;
 function reset(){setQuery("");setCategory("");setOpenOverrides({});setOpenCards([]);}
 function toggleCategory(name:string,open:boolean){setOpenOverrides(old=>({...old,[name]:!open}));}
 function toggleCard(id:string){setOpenCards(old=>old.includes(id)?old.filter(value=>value!==id):[...old,id]);}
 return <section className={styles.catalog} aria-label="Consulta pediátrica">
  <EmergencyPatientForm patient={patient} onApply={setPatient}/>
  <div className={styles.toolbar}>
   <div className={styles.searchBox}>
    <label htmlFor="pediatric-emergency-search">Encontre uma condição ou medicamento</label>
    <div className={styles.searchField}><Search size={21} aria-hidden="true"/><input id="pediatric-emergency-search" type="search" placeholder="Ex.: asma, dipirona, cistite" value={query} onChange={event=>{setQuery(event.target.value);setOpenOverrides({});}} autoComplete="off"/>{query&&<button type="button" onClick={()=>{setQuery("");setOpenOverrides({});}} aria-label="Limpar busca"><X size={20}/></button>}</div>
   </div>
   <div className={styles.filterBox}><label htmlFor="pediatric-emergency-category">Especialidade</label><select id="pediatric-emergency-category" value={category} onChange={event=>{setCategory(event.target.value);setOpenOverrides({});}}><option value="">Todas as categorias</option>{categories.map(name=><option key={name} value={name}>{name}</option>)}</select></div>
  </div>
  <div className={styles.statusLine}><span aria-live="polite"><strong>{countLabel(visible.length)}</strong> em {grouped.size} {grouped.size===1?"categoria":"categorias"}</span>{(query||category)&&<button type="button" onClick={reset}>Limpar filtros</button>}</div>
  <p className={styles.notice}><ShieldCheck size={16} aria-hidden="true"/><span>Referência educacional pediátrica. Conteúdo em desenvolvimento, não homologado para uso assistencial.</span></p>
  <div className={styles.grid}>
   {categories.filter(name=>grouped.has(name)).map(name=>{
    const items=grouped.get(name)!;
    const isOpen=openOverrides[name]??(searching||category===name);
    const Icon=name==="Cardiovascular"?HeartPulse:name==="Respiratório"?Activity:BookOpen;
    const conditions=groupBy(items,r=>r.condition);
    return <article key={name} className={styles.category} data-open={isOpen}>
     <button className={styles.categoryButton} type="button" aria-expanded={isOpen} aria-controls={"ped-category-"+categories.indexOf(name)} onClick={()=>toggleCategory(name,isOpen)}>
      <span className={styles.categoryIcon}><Icon size={22} aria-hidden="true"/></span><span className={styles.categoryTitle}><strong>{name}</strong><small>{countLabel(items.length)}</small></span><ChevronDown size={20} className={styles.chevron} aria-hidden="true"/>
     </button>
     {isOpen&&<div id={"ped-category-"+categories.indexOf(name)} className={styles.conditions}>
      {Array.from(conditions).map(([condition,entries])=><section key={condition} className={styles.condition}>
       <h3>{condition}</h3>
       {entries.map(item=>{const opened=openCards.includes(item.id);return <div key={item.id} className={styles.medication}>
        <button type="button" className={styles.medicationButton} aria-expanded={opened} aria-controls={item.id+"-content"} onClick={()=>toggleCard(item.id)}><span>{item.medication}</span><ChevronDown size={18} className={styles.chevron}/></button>
        {opened&&<div id={item.id+"-content"} className={styles.details}>{item.content.some(block=>block.label.startsWith("Posologia"))&&<EmergencyDosePanel patient={patient} medication={item.medication}/>}{item.content.map((block,i)=><MedicationContent key={i} label={block.label} text={block.text}/>)}</div>}
       </div>;})}
      </section>)}
     </div>}
    </article>;
   })}
  </div>
  {!visible.length&&<div className={styles.empty}><Search size={30} aria-hidden="true"/><h3>{records.length?"Nenhuma ficha encontrada":"Conteúdo indisponível"}</h3><p>{records.length?"Tente outro nome ou escolha uma categoria diferente.":"Não há fichas disponíveis para consulta neste momento."}</p>{records.length>0&&<button type="button" onClick={reset}>Limpar filtros</button>}</div>}
 </section>;
}
