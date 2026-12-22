import Link from "next/link";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import Shell from "@/components/mentory/Shell";
import {pageIdentity} from "@/lib/mentory/server";
import {readReferenceRecords} from "@/lib/clinical-reference-server";
import {canReviewClinical,canHomologateClinical,recordClinicalIndexReview,getClinicalReviewHistory} from "@/lib/clinical-review-server";
import {pediatricEmergencyIndex} from "@/lib/pediatric-emergency";
import {referenceStatus,referenceSearch} from "@/lib/clinical-reference-types";

export const dynamic="force-dynamic";
const path="/mentory/admin/revisao-clinica/referencias";
export default async function Page({searchParams}:{searchParams:Promise<{record?:string;q?:string;kind?:string;feedback?:string}>}){
 const actor=await pageIdentity();
 if(!actor.admin)redirect("/mentory");
 const [reviewer,homologator,params]=await Promise.all([canReviewClinical(actor.id),canHomologateClinical(actor.id),searchParams]);
 const records=await readReferenceRecords();
 const filtered=records.filter(r=>(!params.kind||r.index.kind===params.kind)&&referenceSearch(r.index.title).includes(referenceSearch(params.q||"")));
 const selected=filtered.find(r=>r.index.recordId===params.record)||filtered[0];
 const history=selected?.payload?await getClinicalReviewHistory(selected.index.recordId,selected.index.version):[];
 const payload=selected?.payload;
 const state=selected?.status??"not_synced";
 async function save(form:FormData){"use server";
  const recordId=String(form.get("recordId")??"");
  try{await recordClinicalIndexReview({recordId,version:String(form.get("version")??""),state:String(form.get("state")??""),reference:String(form.get("reference")??""),reason:String(form.get("reason")??""),confirmedFields:form.get("confirmedFields")==="on",password:String(form.get("password")??""),crm:String(form.get("crm")??""),uf:String(form.get("uf")??"")});}
  catch{redirect(path+"?"+new URLSearchParams({record:recordId,feedback:"error"}));}
  revalidatePath(path);revalidatePath("/mentory/bonus/modelo-prescricao");revalidatePath("/mentory/bonus/soroterapia");
  redirect(path+"?"+new URLSearchParams({record:recordId,feedback:"saved"}));
 }
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
  <div className="page-heading"><Link href="/mentory/admin/revisao-clinica">← Revisão de doses de medicações</Link><h1>Revisão das referências clínicas</h1><p>Infusão contínua e Prescrições de Emergência · {records.filter(r=>r.payload).length} de {records.length} versões originais importadas.</p></div>
  <p className="medication-catalog-note"><strong>Conteúdo documental, não liberado para conduta.</strong> O guia inclui referências adultas e pediátricas. Compare todas as informações, unidades, tabelas e contexto da seção com o documento original antes de aprovar. A homologação exige aprovação documental, autorização de revisor e identificação profissional.</p>
  <form className="panel form-grid"><label>Tipo<select name="kind" defaultValue={params.kind??""}><option value="">Todos</option><option value="infusion">Infusão contínua</option><option value="emergency">Prescrições de Emergência</option></select></label><label>Buscar seção ou medicamento<input name="q" defaultValue={params.q??""}/></label><button className="btn btn-outline">Filtrar</button></form>
  <div className="clinical-workspace" style={{display:"flex",flexWrap:"wrap",gap:16,alignItems:"start"}}>
   <section className="panel" style={{flex:"1 1 230px",minWidth:0}}><h2>Fontes ({filtered.length})</h2><div style={{display:"grid",gap:8,maxHeight:"65vh",overflowY:"auto"}}>{filtered.map(r=><Link key={r.index.recordId} href={path+"?"+new URLSearchParams({record:r.index.recordId,q:params.q??"",kind:params.kind??""})} style={{border:"1px solid #29465b",borderRadius:8,padding:12,background:selected?.index.recordId===r.index.recordId?"#19445a":undefined}}><strong>{r.index.title}</strong><p>{referenceStatus[r.status]??r.status}</p></Link>)}</div></section>
   {selected&&<section className="panel" style={{flex:"3 1 480px",minWidth:0}}><h2>{selected.index.title}</h2><p>{selected.index.source} · {referenceStatus[state]??state}</p>{selected.index.pageStart&&<p>Páginas {selected.index.pageStart}–{selected.index.pageEnd}</p>}
    <details><summary>Versão e rastreabilidade</summary><p style={{overflowWrap:"anywhere"}}>{selected.index.version}</p><p style={{overflowWrap:"anywhere"}}>SHA-256 da fonte: {selected.index.sourceSha256}</p></details>
    {params.feedback==="saved"&&<p role="status" style={{color:"#a3e635"}}>Decisão registrada.</p>}{params.feedback==="error"&&<p role="alert" style={{color:"#ffb4a9"}}>Não foi possível registrar a decisão. Verifique suas permissões, os campos e a senha.</p>}
    {!payload?<p>Versão original ainda não importada.</p>:<><h3>Conteúdo original para conferência</h3>{payload.kind==="emergency"&&<p>Fichas pediátricas selecionadas para a consulta educacional: {pediatricEmergencyIndex.filter(entry=>entry.recordId===selected.index.recordId&&entry.version===selected.index.version).length}. A versão integral permanece aqui para rastreabilidade; a seleção pediátrica não equivale a homologação clínica.</p>}{payload.kind==="infusion"?<dl className="medication-catalog-fields">{Object.entries(payload.fields).map(([key,value])=><div key={key}><dt>{key}</dt><dd style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{value??"Não informado"}</dd></div>)}</dl>:<div style={{display:"grid",gap:8}}>{payload.topics.map((t,ti)=><details key={ti} className="panel"><summary style={{cursor:"pointer"}}><strong>{t.title}</strong> · {t.items.length} trechos</summary>{t.items.map((i,ii)=><article key={ii} style={{borderTop:"1px solid #29465b",padding:"14px 0"}}><h4>{i.title}</h4><small>Páginas {i.pages.join(", ")}</small><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",lineHeight:1.6}}>{i.text}</p></article>)}</details>)}</div>}
    {(reviewer||homologator&&state==="document_approved")?<form action={save} className="form-grid" autoComplete="off"><h3>Registrar decisão</h3><input type="hidden" name="recordId" value={selected.index.recordId}/><input type="hidden" name="version" value={selected.index.version}/><label>Decisão<select name="state">{reviewer&&<><option value="in_review">Em revisão</option><option value="correction_required">Correção necessária</option><option value="document_approved">Aprovada documentalmente</option><option value="revoked">Revogada</option></>}{homologator&&state==="document_approved"&&<option value="clinical_homologated">Homologada clinicamente</option>}</select></label><label>Referência bibliográfica<input name="reference" required minLength={3} maxLength={1000}/></label><label>Justificativa<textarea name="reason" required minLength={8} maxLength={2000}/></label><label style={{display:"flex",flexDirection:"row",gap:10,alignItems:"flex-start"}}><input type="checkbox" name="confirmedFields" style={{width:18,height:18,minWidth:18,flex:"0 0 18px",margin:0,padding:0}}/><span>Conferi integralmente esta versão com a fonte original, inclusive as distinções entre pacientes adultos e pediátricos.</span></label><label>Senha atual<input type="password" name="password" autoComplete="current-password"/></label>{homologator&&<><label>CRM<input name="crm" inputMode="numeric" maxLength={10}/></label><label>UF do CRM<select name="uf"><option value="">Selecione</option>{["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map(uf=><option key={uf}>{uf}</option>)}</select></label></>}<button className="btn btn-primary">Registrar decisão</button></form>:<p>Consulta somente. <Link href="/mentory/admin/acessos/revisores">Gerenciar revisores</Link></p>}
    <h3>Histórico de revisão</h3>{history.length?history.map(e=><article key={e.id}><strong>{referenceStatus[e.state]??e.state}</strong><p>{e.reviewedAt.toISOString()} · {e.reference}</p><p>{e.reason}</p></article>):<p>Nenhuma decisão registrada.</p>}</>}
   </section>}
  </div>
 </Shell>;
}
