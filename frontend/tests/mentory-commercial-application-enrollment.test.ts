import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eligibleApplicationAccountWhere} from '../lib/mentory/application-enrollment-policy';
import {calculateCommercialQuote} from '../lib/mentory/commercial-quote';
import {buildReceivables} from '../lib/mentory/commercial-receivables';
import {renewalPeriod} from '../lib/mentory/commercial-renewal-period';
import {hasEffectiveService} from '../lib/mentory/commercial-service-composition';
import {canTransitionApplication} from '../lib/mentory/application-status';
import {canTransitionProposal} from '../lib/mentory/commercial-proposal-status';
import {summarizeReceivables} from '../lib/mentory/commercial-finance-balances';

const now=new Date('2026-12-29T12:00:00Z');
test('enrollment requires verified email and either paid legacy access or an effective formalized Mentory grant',()=>{
 const query=eligibleApplicationAccountWhere('candidate@example.test',now);
 assert.deepEqual(query,{email:{equals:'candidate@example.test',mode:'insensitive'},emailVerified:{not:null},OR:[
  {mentoryEnrollments:{some:{status:'ACTIVE',subscription:{status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now},renewalTermsVersion:{startsWith:'manual-commercial-'}}}}},
  {commercialSubscriptions:{some:{revokedAt:null,startsAt:{lte:now},contract:{status:'FORMALIZED'},grants:{some:{serviceCode:'MENTORY',revokedAt:null,startsAt:{lte:now},endsAt:{gt:now}}}}}}
 ]});
 assert.equal(canTransitionApplication('APPROVED','ENROLLED',false),false);
 assert.equal(canTransitionApplication('APPROVED','ENROLLED',true),true);
 assert.equal(canTransitionApplication('WITHDRAWN','ENROLLED',true),false);
});
test('approved commercial terms: new sale, receipt balances and renewal independent of benefits',()=>{
 const validUntil=new Date('2027-01-01T12:00:00Z');
 for(const [from,to] of [['NEW','IN_REVIEW'],['IN_REVIEW','NEGOTIATION'],['NEGOTIATION','APPROVED']])assert.equal(canTransitionApplication(from,to),true);
 assert.equal(canTransitionProposal('DRAFT','SENT',validUntil,now),true);
 assert.equal(canTransitionProposal('SENT','ACCEPTED',validUntil,now),true);
 assert.equal(canTransitionProposal('SENT','ACCEPTED',now,now),false);
 for(const amountCents of [600000,360000,24900,49900]){
  const q=calculateCommercialQuote({amountCents,entryCents:0,installments:1,maxInstallments:1,minEntryCents:0,interestBps:0});
  assert.equal(q.totalCents,amountCents);
  const obligations=buildReceivables(q,amountCents,['2026-12-29']);
  assert.ok(obligations);
  assert.equal(summarizeReceivables(obligations.map(o=>({...o,receipts:[]})),now).outstanding,amountCents);
  assert.equal(summarizeReceivables(obligations.map(o=>({...o,receipts:[{amountCents}]})),now).outstanding,0);
 }
 const mentory=renewalPeriod(now,null,6)!;
 const pcr=renewalPeriod(now,null,12)!;
 const whatsapp=renewalPeriod(now,null,6)!;
 const newPeriod=renewalPeriod(now,mentory.endsAt,6)!;
 const newPcr=renewalPeriod(newPeriod.startsAt,pcr.endsAt,12)!;
 const newWhatsApp=renewalPeriod(newPeriod.startsAt,whatsapp.endsAt,6)!;
 assert.deepEqual(newPeriod.startsAt,mentory.endsAt);
 assert.deepEqual(newPcr.startsAt,pcr.endsAt);
 assert.deepEqual(newWhatsApp.startsAt,whatsapp.endsAt);
 const grants=[{service:'MENTORY' as const,...mentory,revokedAt:null},{service:'PCR' as const,...pcr,revokedAt:null}];
 assert.equal(hasEffectiveService(grants,'MENTORY',mentory.endsAt),false);
 assert.equal(hasEffectiveService(grants,'PCR',mentory.endsAt),true);
 assert.equal(hasEffectiveService(grants,'PCR',pcr.endsAt),false);
 assert.equal(hasEffectiveService([{...grants[1],revokedAt:now}],'PCR',now),false);
});
