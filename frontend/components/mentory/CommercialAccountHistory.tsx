import Link from '@/components/mentory/NavigationLink';
import {accountContractState,type AccountContract} from '@/lib/mentory/commercial-account-state';
import {money} from '@/lib/mentory/domain';
import {paymentLabels,serviceLabels} from '@/lib/mentory/commercial-v1-policy';
const date=(d:Date)=>d.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const states={active:'Ativo',scheduled:'Programado',expired:'Vencido',inactive:'Inativo'} as const;

export default function CommercialAccountHistory({items,total,page,payments,now}:{items:(AccountContract&{id:string})[];total:number;page:number;payments:boolean;now:Date}){
 const route='/mentory/conta/'+(payments?'pagamentos':'assinatura');
 return <section aria-label={payments?'Histórico financeiro':'Contratações e benefícios'} style={{display:'grid',gap:16}}>
  <h2>{payments?'Histórico de pagamentos':'Contratações e benefícios'}</h2>
  {payments&&<p>Valores registrados pela equipe comercial. O pagamento é realizado fora da plataforma; não há cobrança automática.</p>}
  {!total&&<div className="notice">{payments?'Nenhum pagamento no módulo comercial está vinculado a esta conta. Se já realizou um pagamento, fale com a equipe para consultar o histórico.':'Nenhum contrato do módulo comercial está vinculado a esta conta.'}</div>}
  {items.map(contract=>{
   const state=accountContractState(contract,now);
   return <article key={contract.id} className="panel" style={{padding:16,minWidth:0,display:'grid',gap:12}}>
    <div><h3>{state.productName}</h3><p>Contratação em {date(contract.formalizedAt)}</p></div>
    <div className="subscription-grid">
     <div><span>Valor contratado</span><strong>{money(state.total)}</strong></div>
     <div><span>Situação do pagamento</span><strong>{state.paymentStatus}</strong></div>
     {payments&&<><div><span>Recebimentos líquidos registrados</span><strong>{money(state.paid)}</strong></div>{state.pendingBalance!==null&&contract.receivables.length>0&&<div><span>Saldo registrado a receber</span><strong>{money(state.pendingBalance)}</strong></div>}</>}
     {!payments&&<div><span>Situação contratual dos acessos</span><strong>{state.accessStatus}</strong></div>}
    </div>
    {!payments&&state.grantStates.length>0&&<div style={{display:'grid',gap:8}}><h4>Benefícios deste contrato</h4>{state.grantStates.map(grant=><div key={grant.serviceCode} style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12,padding:12,border:'1px solid var(--border)',borderRadius:10}}><div><strong>{serviceLabels[grant.serviceCode]??'Serviço contratado'}</strong><p>{date(grant.startsAt)} a {date(grant.endsAt)}</p></div><span className={'student-status '+(grant.state==='active'?'active':grant.state==='expired'||grant.state==='inactive'?'canceled':'pending')}>{states[grant.state]}</span></div>)}</div>}
    {payments&&<><h4>Recebimentos</h4>{state.receipts.length===0?<p>Nenhum recebimento registrado neste contrato.</p>:state.receipts.map((receipt,i)=><div key={i} style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'center',justifyContent:'space-between',borderTop:'1px solid var(--border)',paddingTop:12}}><div><strong>{money(receipt.amountCents)}</strong><p>{paymentLabels[receipt.method]??'Pagamento externo'} · {date(receipt.paidAt)}</p></div><span className={'student-status '+(receipt.reversal?'canceled':'active')}>{receipt.reversal?'Estornado':'Registrado'}</span></div>)}</>}
   </article>;
  })}
  {total>0&&<nav aria-label="Paginação do histórico" style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>{page>1&&<Link className="btn btn-outline" href={route+'?page='+(page-1)}>Anterior</Link>}<span>Página {page} de {Math.ceil(total/10)}</span>{page*10<total&&<Link className="btn btn-outline" href={route+'?page='+(page+1)}>Próxima</Link>}</nav>}
 </section>;
}
