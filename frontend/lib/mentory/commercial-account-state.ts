export type AccountReceipt = {
 amountCents:number; paidAt:Date; method:string;
 reversal:{reversedAt:Date}|null;
};
type AccountReceivable={amountCents:number;dueAt:Date;status:string;receipts:readonly AccountReceipt[]};
type AccountGrant={serviceCode:string;startsAt:Date;endsAt:Date;revokedAt:Date|null};
type AccountSubscription={startsAt:Date;endsAt:Date;revokedAt:Date|null;grants:readonly AccountGrant[]};
export type AccountContract={
 status:string;totalCents:number;formalizedAt:Date;snapshot:unknown;
 receivables:readonly AccountReceivable[];commercialSubscription:AccountSubscription|null;
};
export function accountContractState(contract:AccountContract,now:Date){
 const formalized=contract.status==='FORMALIZED';
 const snapshot=contract.snapshot&&typeof contract.snapshot==='object'&&!Array.isArray(contract.snapshot)?contract.snapshot as Record<string,unknown>:{};
 const productName=typeof snapshot.productName==='string'&&snapshot.productName.trim()?snapshot.productName:'Produto contratado';
 const total=contract.totalCents;
 const receipts=contract.receivables.flatMap(r=>r.receipts);
 const paid=receipts.filter(r=>!r.reversal).reduce((sum,r)=>sum+r.amountCents,0);
 const pendingBalance=formalized?contract.receivables.filter(r=>r.status==='OPEN').reduce((sum,r)=>sum+Math.max(0,r.amountCents-r.receipts.filter(p=>!p.reversal).reduce((s,p)=>s+p.amountCents,0)),0):null;
 const paymentStatus=!formalized?'Contrato inativo':!contract.receivables.length?'Recebimentos não registrados':pendingBalance===0&&paid===total?'Pagamento registrado':pendingBalance===0?'Recebimentos a conferir':paid>0?'Pagamento parcial':'Aguardando pagamento';
 const sub=contract.commercialSubscription;
 const grantStates=(sub?.grants??[]).map(g=>{
  const startsAt=new Date(Math.max(g.startsAt.getTime(),sub!.startsAt.getTime()));
  const state:'inactive'|'scheduled'|'expired'|'active'=!formalized||sub!.revokedAt||g.revokedAt||g.endsAt<=startsAt?'inactive':startsAt>now?'scheduled':g.endsAt<=now?'expired':'active';
  return {...g,startsAt,state};
 });
 const active=grantStates.some(g=>g.state==='active');
 const scheduled=grantStates.some(g=>g.state==='scheduled');
 const accessStatus=!formalized?'Contrato inativo':!sub?'Aguardando ativação':sub.revokedAt?'Acesso revogado':active?'Benefícios ativos':scheduled?'Acesso programado':grantStates.some(g=>g.state==='expired')?'Acesso expirado':'Acesso inativo';
 return {productName,paymentStatus,total,paid,pendingBalance,accessStatus,grantStates,receipts:[...receipts].sort((a,b)=>b.paidAt.getTime()-a.paidAt.getTime())};
}
