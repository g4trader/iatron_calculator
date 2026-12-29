import assert from 'node:assert/strict';
import {test} from 'node:test';
import {accountContractState,type AccountContract,type AccountReceipt} from '../lib/mentory/commercial-account-state';

const now=new Date('2026-12-29T16:00:00Z');
const start=new Date('2026-12-01T00:00:00Z');
const end=new Date('2027-06-01T00:00:00Z');
const pcrEnd=new Date('2027-12-01T00:00:00Z');
const base:AccountContract={status:'FORMALIZED',totalCents:360000,formalizedAt:start,
 snapshot:{productName:'Ped Expert Mentory'},receivables:[{amountCents:360000,dueAt:start,status:'OPEN',receipts:[]}],commercialSubscription:null};
const paid:AccountReceipt={amountCents:360000,method:'PIX',paidAt:start,reversal:null};
const subscription={startsAt:start,endsAt:end,revokedAt:null,grants:[
 {serviceCode:'MENTORY',startsAt:start,endsAt:end,revokedAt:null},
 {serviceCode:'PCR',startsAt:start,endsAt:pcrEnd,revokedAt:null},
 {serviceCode:'WHATSAPP_CLOSED',startsAt:start,endsAt:end,revokedAt:null}
]};
const withReceipts=(...receipts:AccountReceipt[]):AccountContract=>({...base,receivables:[{...base.receivables[0],receipts}]});
test('formalized contract without payment has no fictitious access or receipt',()=>{
 const result=accountContractState(base,now);
 assert.equal(result.paymentStatus,'Aguardando pagamento');assert.equal(result.accessStatus,'Aguardando ativação');assert.equal(result.pendingBalance,360000);assert.equal(result.paid,0);
});
test('manual receipt is visible but does not activate access',()=>{
 const result=accountContractState(withReceipts(paid),now);
 assert.equal(result.paymentStatus,'Pagamento registrado');assert.equal(result.accessStatus,'Aguardando ativação');assert.equal(result.pendingBalance,0);
});
test('partial receipt and reversal reflect actual net payment',()=>{
 const partial={...paid,amountCents:120000};const reversal={...paid,amountCents:240000,reversal:{reversedAt:now}};
 const result=accountContractState(withReceipts(partial,reversal),now);
 assert.equal(result.paymentStatus,'Pagamento parcial');assert.equal(result.paid,120000);assert.equal(result.pendingBalance,240000);assert.equal(result.receipts.length,2);
});
test('all three purchased benefits show individual validity',()=>{
 const result=accountContractState({...withReceipts(paid),commercialSubscription:subscription},now);
 assert.equal(result.accessStatus,'Benefícios ativos');assert.equal(result.grantStates.length,3);
 const afterMentory=accountContractState({...base,commercialSubscription:subscription},new Date('2027-07-01T00:00:00Z'));
 assert.deepEqual(afterMentory.grantStates.map(g=>g.state),['expired','active','expired']);
});
test('revoked and inactive contracts do not show active access',()=>{
 for(const contract of [{...base,commercialSubscription:{...subscription,revokedAt:now}},{...base,status:'CANCELLED',commercialSubscription:subscription}]){
  const state=accountContractState(contract,now);
  assert.ok(state.grantStates.every(g=>g.state==='inactive'));
 }
});
test('scheduled grants start no sooner than the subscription',()=>{
 const future=new Date('2027-01-01T00:00:00Z');
 const state=accountContractState({...base,commercialSubscription:{...subscription,startsAt:future}},now);
 assert.equal(state.accessStatus,'Acesso programado');
 assert.ok(state.grantStates.every(g=>g.state==='scheduled'&&g.startsAt.getTime()===future.getTime()));
});
test('a standalone product must not display unrelated benefits',()=>{
 const state=accountContractState({...base,commercialSubscription:{...subscription,grants:[subscription.grants[1]]}},now);
 assert.deepEqual(state.grantStates.map(g=>g.serviceCode),['PCR']);
});
