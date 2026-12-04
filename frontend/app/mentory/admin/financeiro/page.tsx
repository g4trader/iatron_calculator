import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {commercialFinanceSummary} from '@/lib/mentory/commercial-finance-summary';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
const money=(n:number)=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export default async function Financeiro(){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const s=await commercialFinanceSummary();if(!s)redirect('/mentory/aprender?access=denied');
 const cards=[['Vendas contratadas',s.contracted],['Recebimentos líquidos',s.net],['Contas a receber',s.outstanding],['Saldo vencido',s.overdue]];
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">GESTÃO FINANCEIRA</span><h1>Central Financeira</h1><p>{s.start.toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'America/Sao_Paulo'})} · Registros comerciais Mentory</p></div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,220px),1fr))',gap:12}}>{cards.map(([label,value])=><section className="panel" key={label} style={{padding:16,minWidth:0}}><p>{label}</p><h2 style={{overflowWrap:'anywhere'}}>{money(Number(value))}</h2></section>)}</div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:16,marginTop:16}}>
 <section className="panel"><h2>Desempenho comercial do mês</h2><p>Contratos formalizados: {s.salesCount}</p><p>Novas contratações: {s.newCount} · {money(s.newContracted)}</p><p>Renovações formalizadas: {s.renewalCount} · {money(s.renewalContracted)}</p><p>Assinaturas a vencer em 30 dias sem sucessora ativada: {s.expiring}</p><p>Ticket médio: {money(s.averageTicket)}</p><a href="/mentory/admin/comercial/propostas">Propostas comerciais</a></section>
 <section className="panel"><h2>Movimentação de caixa do mês</h2><p>Recebimentos brutos: {money(s.gross)}</p><p>Estornos: {money(s.reversed)}</p><p>Recebimentos líquidos: {money(s.net)}</p></section>
 <section className="panel"><h2>Carteira de recebíveis</h2><p>A vencer: {money(s.upcoming)}</p><p>Em atraso: {money(s.overdue)}</p><p>Recebimentos não conciliados: {money(s.unreconciled)}</p></section></div>
 <section className="panel" style={{marginTop:16}}><h2>Vendas contratadas por produto</h2><p>Classificação pelo produto registrado no contrato, sem duplicar benefícios incluídos.</p>{s.byProduct.length===0?<p>Nenhum contrato formalizado neste mês.</p>:<div style={{display:"grid",gap:12}}>{s.byProduct.map(p=><div key={p.code} style={{borderBottom:"1px solid var(--border, #ddd)",padding:"12px 0"}}><h3>{p.name}</h3><strong>{money(p.contracted)}</strong><p>{p.count} contratos · Novas vendas: {money(p.contracted-p.renewalContracted)} · Renovações: {money(p.renewalContracted)} ({p.renewals})</p></div>)}</div>}</section><section className="panel" style={{marginTop:16}}><h2>Escopo dos indicadores</h2><p>Somente registros do novo módulo comercial. Pagamentos históricos ainda não foram conciliados ou importados. Valores zerados não significam ausência de receitas anteriores.</p><a href="/mentory/admin/comercial">Produtos e serviços</a></section></Shell>;
}
