import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commercialPaymentReadiness as readiness} from '../lib/mentory/commercial-payment-readiness';
const receipt=(amountCents:number,reconciled=true,reversed=false)=>({amountCents,reconciliation:reconciled?{}:null,reversal:reversed?{}:null});
const due=(amountCents:number,receipts:ReturnType<typeof receipt>[]=[],status='OPEN')=>({amountCents,receipts,status});
test('requires all contractual payments to be received and reconciled',()=>{
 assert.equal(readiness(360000,[due(360000)]).status,'AWAITING_PAYMENT');
 assert.equal(readiness(360000,[due(360000,[receipt(100000)])]).outstandingCents,260000);
 const pending=readiness(360000,[due(360000,[receipt(360000,false)])]);
 assert.equal(pending.status,'AWAITING_RECONCILIATION');
 assert.equal(pending.unreconciledCents,360000);
 assert.equal(readiness(360000,[due(360000,[receipt(360000)])]).ready,true);
});
test('excludes reversals and requires settlement of all obligations, including entry',()=>{
 assert.equal(readiness(360000,[due(100000,[receipt(100000)]),due(260000,[receipt(260000,true,true)])]).ready,false);
 assert.equal(readiness(360000,[due(100000,[receipt(100000)]),due(260000,[receipt(260000,true,true),receipt(260000)])]).ready,true);
});
test('fails closed for absent, inconsistent, cancelled or overpaid obligations',()=>{
 for(const rows of [[],[due(1,[receipt(1)])],[due(360000,[receipt(360000)],'CANCELLED')],[due(100000,[receipt(110000)]),due(260000,[receipt(250000)])],[due(360000,[receipt(-1),receipt(360000)])]])assert.equal(readiness(360000,rows).status,'INVALID');
});
