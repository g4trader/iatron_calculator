import Link from 'next/link';
import {redirect} from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {simulateCommercialQuote,createCommercialProposal} from '@/lib/mentory/commercial-quote-server';
export const dynamic='force-dynamic';
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
export default async function Simulator({searchParams}:{searchParams:Promise<{condition?:string;entry?:string;installments?:string;application?:string;saved?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const q=await searchParams;const now=new Date();
 const conditions=await prisma.mentoryCommercialCondition.findMany({where:{active:true,interestBps:0,startsAt:{lte:now},OR:[{endsAt:null},{endsAt:{gt:now}}],product:{active:true}},include:{product:true,offer:true},orderBy:[{code:'asc'},{version:'desc'}]});
 const eligible=conditions.filter(c=>!c.offer||(c.offer.active&&(!c.offer.startsAt||c.offer.startsAt<=now)&&(!c.offer.endsAt||c.offer.endsAt>now)));
 const [code,version]=String(q.condition??'').split(':');
 const raw=String(q.entry??'').trim().replace(',','.');
 const quote=q.condition&&/^\d{1,8}(\.\d{1,2})?$/.test(raw)&&/^\d{1,3}$/.test(q.installments??'')?await simulateCommercialQuote(code,Number(version),Math.round(Number(raw)*100),Number(q.installments)):null;
 const applications=await prisma.mentoryApplication.findMany({where:{status:{notIn:['REJECTED','WITHDRAWN','ENROLLED']}},select:{id:true,email:true},orderBy:{createdAt:'desc'},take:100});
 async function save(form:FormData){'use server';const [code,version]=String(form.get('condition')??'').split(':');const raw=String(form.get('entry')??'').trim().replace(',','.');const date=String(form.get('validUntil')??'');const end=new Date(date+'T23:59:59-03:00');const valid=/^\d{1,8}(\.\d{1,2})?$/.test(raw)&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(end.getTime())&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;const id=valid?await createCommercialProposal(String(form.get('application')??''),code,Number(version),Math.round(Number(raw)*100),Number(form.get('installments')),end):null;redirect(id?'/mentory/admin/comercial/propostas?application='+encodeURIComponent(String(form.get('application'))):'/mentory/admin/comercial/simulador?saved=no');}
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
 <div className="page-heading"><span className="eyebrow">GESTÃO COMERCIAL</span><h1>Simulador de propostas</h1><p>Simule condições homologadas sem registrar uma venda.</p><Link href="/mentory/admin/comercial">Voltar ao catálogo</Link></div>
 <section className="panel" style={{padding:20,display:'grid',gap:16}}>
 {eligible.length===0?<p>Nenhuma condição comercial ativa. Cadastre e aprove uma condição no catálogo.</p>:<form method="get" style={{display:'grid',gap:12}}><input type="hidden" name="application" value={q.application??""}/><label>Condição comercial<select name="condition" required defaultValue={q.condition??''}><option value="" disabled>Selecione</option>{eligible.map(c=><option key={c.code+':'+c.version} value={c.code+':'+c.version}>{c.product.name} · {c.code} V{c.version} · {c.method} · até {c.maxInstallments}x · entrada mínima {money(c.minEntryCents)}</option>)}</select></label><label>Entrada (R$)<input name="entry" inputMode="decimal" defaultValue={q.entry??'0'} required/></label><label>Parcelas do saldo (0 para entrada integral)<input name="installments" type="number" min={0} max={120} defaultValue={q.installments??'1'} required/></label><button className="btn btn-primary">Simular proposta</button></form>}
 {q.saved==='no'&&<p role="alert">Proposta não registrada. Confira a condição e a validade.</p>}
 {q.condition&&!quote&&<p role="alert">Condição indisponível ou valores inválidos. Confira os limites e tente novamente.</p>}
 {quote&&<div style={{display:'grid',gap:12}}><h2>{quote.productName}</h2><p>Preço oficial: {money(quote.listCents)}</p><h3>Total: {money(quote.totalCents)}</h3><p>Desconto: {money(quote.listCents-quote.totalCents)} · Entrada: {money(quote.entryCents)} · Saldo: {money(quote.balanceCents)}</p><p>Condição {quote.conditionCode} V{quote.conditionVersion} · Sem juros</p>{quote.payments.map(p=><div key={p.number}>Parcela {p.number}: {money(p.amountCents)}</div>)}<p>Simulação sem compromisso. Nenhuma venda ou recebimento registrado.</p><form action={save} style={{display:'grid',gap:12}}><input type="hidden" name="condition" value={q.condition}/><input type="hidden" name="entry" value={q.entry}/><input type="hidden" name="installments" value={q.installments}/><label>Candidatura<select name="application" required defaultValue={q.application??''}><option value="" disabled>Selecione</option>{applications.map(a=><option key={a.id} value={a.id}>{a.email}</option>)}</select></label><label>Validade da proposta<input type="date" name="validUntil" required/></label><button className="btn btn-primary">Salvar proposta como rascunho</button></form></div>}
 </section></Shell>;
}
