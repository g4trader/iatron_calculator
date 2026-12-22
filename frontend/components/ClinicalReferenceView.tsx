"use client";
import {useMemo,useState} from "react";
import {BookOpen,ChevronDown,FilterX,Search,BookOpenCheck} from "lucide-react";
import {referenceSearch,referenceStatus,type ReferenceKind,type ReferenceView} from "@/lib/clinical-reference-types";
const label=(s:string)=>referenceStatus[s]??"Revisão pendente";
const blank={query:"",section:"",status:""};
export function ClinicalReferenceView({kind,records}:{kind:ReferenceKind;records:ReferenceView[]}){
 const [filters,setFilters]=useState(blank);
 const isGuide=kind==="emergency";
 const filtered=useMemo(()=>records.filter(r=>(!filters.section||r.recordId===filters.section)&&(!filters.status||r.status===filters.status)).map(r=>{
  const q=referenceSearch(filters.query.trim());
  if(!q||referenceSearch(r.title).includes(q)||r.fields&&referenceSearch(Object.values(r.fields).join(" ")).includes(q))return r;
  if(!r.topics)return null;
  const topics=r.topics.map(t=>referenceSearch(t.title).includes(q)?t:{...t,items:t.items.filter(i=>referenceSearch(i.title+" "+i.text).includes(q))}).filter(t=>t.items.length);
  return topics.length?{...r,topics}:null;
 }).filter((r):r is ReferenceView=>!!r),[records,filters]);
 const set=(key:keyof typeof blank,value:string)=>setFilters(old=>({...old,[key]:value}));
 const count=records.filter(r=>r.kind==="infusion"?!!r.fields:!!r.topics?.some(t=>t.items.some(i=>!!i.text))).length;
 const pending=records.filter(r=>!r.imported).length;
 return <section className="medication-catalog" aria-label={isGuide?"Guia de prescrições de emergência":"Catálogo de infusão contínua"}>
  <header className="medication-catalog-header"><div><div className="medication-catalog-icon"><BookOpen size={22}/></div><h2>{isGuide?"Guia de prescrições de emergência":"Medicamentos de infusão contínua"}</h2><p>{isGuide?"22 seções · páginas 8 a 206 · edição 2026":"6 medicamentos · planilha original"}</p></div><span className="medication-catalog-review"><BookOpenCheck size={17}/>{count} {isGuide?"seções disponíveis":"fichas disponíveis"}</span></header>
  <p className="medication-catalog-note" role="note">{isGuide?"Material documental da edição de 2026, que inclui referências adultas e pediátricas. Não é um protocolo pediátrico nem uma prescrição individual.":"Consulta documental da planilha original de infusão contínua. Não realiza nenhum cálculo."} Materiais com revisão pendente estão disponíveis para estudo durante o desenvolvimento. Confira o contexto da fonte original; não utilize como prescrição ou protocolo homologado.</p>
  {pending>0&&<p className="medication-catalog-note medication-catalog-sync">{pending} {isGuide?"seções":"fichas"} aguardam importação da versão original.</p>}
  <div className="medication-catalog-filters" style={{gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,190px),1fr))"}}>
   <label className="medication-catalog-search">{isGuide?"Buscar medicamento ou tema":"Buscar medicamento"}<div><Search size={18}/><input type="search" value={filters.query} onChange={e=>set("query",e.target.value)} placeholder={isGuide?"Medicamento, seção ou condição":"Nome do medicamento"} autoComplete="off"/></div></label>
   <label>{isGuide?"Seção":"Medicamento"}<select value={filters.section} onChange={e=>set("section",e.target.value)}><option value="">Todos</option>{records.map(r=><option key={r.recordId} value={r.recordId}>{r.title}</option>)}</select></label>
   <label>Situação<select value={filters.status} onChange={e=>set("status",e.target.value)}><option value="">Todas</option>{Object.entries(referenceStatus).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <button className="medication-catalog-reset" type="button" onClick={()=>setFilters(blank)}><FilterX size={17}/>Limpar filtros</button>
  </div>
  <div className="medication-catalog-results"><p aria-live="polite">{filtered.length} de {records.length} {isGuide?"seções":"medicamentos"} encontrados</p><small>Ordem da fonte original</small></div>
  <div className={isGuide?"grid gap-4 sm:grid-cols-2":"grid gap-3"}>
   {filtered.map(r=><details className="medication-catalog-record" key={r.recordId} open={filters.query.trim()?true:undefined}>
    <summary style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center",padding:"16px"}}><div style={{flex:"1 1 210px",minWidth:0}}><strong style={{display:"block",fontSize:16,overflowWrap:"anywhere"}}>{r.title}</strong><small>{isGuide?"Páginas "+r.pageStart+"–"+r.pageEnd:"Linha "+(r.row??r.recordId.split(":")[1])}</small></div><span className={"medication-catalog-status medication-catalog-status-"+r.status}>{label(r.status)}</span><ChevronDown className="medication-catalog-chevron" size={18}/></summary>
    <div className="medication-catalog-detail">
     {r.imported&&r.status!=="clinical_homologated"&&<p className="medication-catalog-note" role="note">Material de estudo · versão sem homologação clínica.</p>}
     <p className="medication-catalog-reference">{r.source}</p>
     {!r.imported?<p className="medication-catalog-locked">Versão de origem ainda não importada.</p>:isGuide?<div style={{display:"grid",gap:12}}>{r.topics?.map((t,ti)=><div key={ti} style={{minWidth:0}}><h3 style={{fontSize:14,margin:"8px 0"}}>{t.title}</h3>{t.items.map((i,ii)=><details key={ii} style={{borderTop:"1px solid #29465b",padding:"10px 0"}}><summary style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,cursor:"pointer"}}><span><strong>{i.title}</strong><small style={{display:"block",opacity:.8}}>Pág. {i.pages.join(", ")}</small></span><ChevronDown size={16}/></summary>{i.text?<div style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",padding:"12px 0",lineHeight:1.6}}>{i.text}</div>:<p className="medication-catalog-locked">Detalhes indisponíveis nesta versão. Consulte a situação da seção.</p>}</details>)}</div>)}</div>:r.fields?<dl className="medication-catalog-fields">{Object.entries(r.fields).map(([key,value])=><div key={key}><dt>{key}</dt><dd style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{value??"Não informado"}</dd></div>)}</dl>:<p className="medication-catalog-locked">Detalhes indisponíveis nesta versão. Consulte a situação da ficha.</p>}
    </div></details>)}
  </div>
  {!filtered.length&&<div className="medication-catalog-empty"><Search size={28}/><h3>Nenhum resultado</h3><p>Altere os filtros ou o termo da pesquisa.</p><button className="medication-catalog-reset" onClick={()=>setFilters(blank)}>Limpar filtros</button></div>}
 </section>
}
