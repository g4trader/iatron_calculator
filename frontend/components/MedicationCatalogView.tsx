"use client";

import { useMemo, useState } from "react";
import { BookOpen, ChevronDown, FilterX, Search, BookOpenCheck } from "lucide-react";
import type { MedicationEntry } from "@/lib/clinical-medication-catalog";
import { filterMedicationEntries, medicationStatusLabels } from "@/lib/clinical-medication-filters";

const emptyFilters={query:"",category:"",route:"",status:""};
const detailLabels=["Dose habitual","Intervalo","Dose máxima","Preparo/Diluição","Macete (fator)","Alertas/Restrições","Fonte"] as const;
function options(items:string[]){return Array.from(new Set(items)).sort((a,b)=>a.localeCompare(b,"pt-BR"))}

export function MedicationCatalogView({entries}:{entries:MedicationEntry[]}){
 const [filters,setFilters]=useState(emptyFilters);
 const categoryOptions=useMemo(()=>options(entries.map(item=>item.category)),[entries]);
 const routeOptions=useMemo(()=>options(entries.flatMap(item=>item.route?[item.route]:[])),[entries]);
 const filtered=useMemo(()=>filterMedicationEntries(entries,filters),[entries,filters]);
 const available=entries.filter(item=>!!item.fields).length;
 const unsynced=entries.filter(item=>item.status==="not_synced").length;
 const update=(key:keyof typeof emptyFilters,value:string)=>setFilters(old=>({...old,[key]:value}));
 return <section className="medication-catalog" aria-label="Catálogo de medicamentos">
  <header className="medication-catalog-header">
   <div><div className="medication-catalog-icon"><BookOpen size={22} aria-hidden="true"/></div><h2>Catálogo de medicamentos</h2><p>{entries.length} fichas · {new Set(entries.map(item=>item.name)).size} medicamentos · {categoryOptions.length} categorias</p></div>
   <span className="medication-catalog-review"><BookOpenCheck size={17} aria-hidden="true"/>{available} fichas disponíveis</span>
  </header>
  <p className="medication-catalog-note" role="note">Consulta documental das fontes originais. Materiais com revisão pendente estão disponíveis para estudo durante o desenvolvimento. Verifique a fonte e a adequação ao paciente; a consulta não constitui protocolo homologado, prescrição ou cálculo de dose.</p>
  {unsynced>0&&<p className="medication-catalog-note medication-catalog-sync">{unsynced} fichas ainda não possuem uma versão correspondente à planilha no banco de dados. A identificação permanece disponível.</p>}
  <div className="medication-catalog-filters">
   <label className="medication-catalog-search">Buscar medicamento<div><Search size={18} aria-hidden="true"/><input type="search" value={filters.query} onChange={e=>update("query",e.target.value)} placeholder="Nome, categoria ou apresentação" autoComplete="off"/></div></label>
   <label>Categoria<select value={filters.category} onChange={e=>update("category",e.target.value)}><option value="">Todas as categorias</option>{categoryOptions.map(option=><option key={option}>{option}</option>)}</select></label>
   <label>Via<select value={filters.route} onChange={e=>update("route",e.target.value)} disabled={!routeOptions.length}><option value="">Todas as vias</option>{routeOptions.map(option=><option key={option}>{option}</option>)}</select></label>
   <label>Situação<select value={filters.status} onChange={e=>update("status",e.target.value)}><option value="">Todas as situações</option>{Object.entries(medicationStatusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <button type="button" className="medication-catalog-reset" onClick={()=>setFilters(emptyFilters)}><FilterX size={17} aria-hidden="true"/>Limpar filtros</button>
  </div>
  <div className="medication-catalog-results"><p aria-live="polite">{filtered.length} de {entries.length} fichas encontradas</p><small>Ordem da planilha original</small></div>
  <div className="medication-catalog-list">
   <div className="medication-catalog-columns" aria-hidden="true"><span>Medicamento / categoria</span><span>Apresentação</span><span>Via</span><span>Situação</span><span/></div>
   {filtered.map(item=><details className="medication-catalog-record" key={item.row}>
    <summary>
     <div className="medication-catalog-drug"><strong>{item.name}</strong><small>{item.category}</small></div>
     <div className="medication-catalog-presentation"><small className="medication-catalog-mobile-label">Apresentação</small><span>{item.presentation??"Não disponível"}</span></div>
     <div className="medication-catalog-route"><small className="medication-catalog-mobile-label">Via</small><span>{item.route??"—"}</span></div>
     <span className={"medication-catalog-status medication-catalog-status-"+item.status}>{medicationStatusLabels[item.status]}</span>
     <ChevronDown className="medication-catalog-chevron" size={18} aria-hidden="true"/>
    </summary>
    <div className="medication-catalog-detail">
     {item.fields&&item.status!=="clinical_homologated"&&<p className="medication-catalog-note" role="note">Material de estudo · versão sem homologação clínica.</p>}
     <p className="medication-catalog-reference">Ficha {item.row} · Fonte: {item.source??"Versão correspondente não disponível"}</p>
     {item.fields?<dl className="medication-catalog-fields">{detailLabels.map(label=><div key={label} className={["Preparo/Diluição","Alertas/Restrições","Fonte"].includes(label)?"medication-catalog-wide":undefined}><dt>{label}</dt><dd>{item.fields?.[label]??"Não informado"}</dd></div>)}</dl>:<p className="medication-catalog-locked">Detalhes indisponíveis nesta versão. Consulte a situação da ficha.</p>}
    </div>
   </details>)}
   {!filtered.length&&<div className="medication-catalog-empty"><Search size={28} aria-hidden="true"/><h3>Nenhuma ficha encontrada</h3><p>Altere os filtros ou busque outro medicamento.</p><button type="button" className="medication-catalog-reset" onClick={()=>setFilters(emptyFilters)}>Limpar filtros</button></div>}
  </div>
 </section>;
}
