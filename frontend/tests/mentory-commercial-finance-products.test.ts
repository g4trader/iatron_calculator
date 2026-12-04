import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeProducts} from '../lib/mentory/commercial-finance-products';
const start=new Date('2026-12-01T03:00:00Z'),end=new Date('2027-01-01T03:00:00Z'),now=new Date('2026-12-15T12:00:00Z');
const snapshot={productCode:'MENTORY',productName:'Mentoria',services:['MENTORY','PCR','WHATSAPP_CLOSED']};
const pcr={productCode:'PCR',productName:'Folha PCR'};
test('bundle counted once, renewal separated, prior-month reversal and partial balance reconcile',()=>{
 const rows=summarizeProducts([{snapshot,totalCents:360000,proposal:{renewalOfId:null}},{snapshot,totalCents:600000,proposal:{renewalOfId:'old'}},{snapshot:pcr,totalCents:10000,proposal:{renewalOfId:null}}],[{amountCents:100000,paidAt:now,reversal:null,receivable:{contract:{snapshot}}},{amountCents:20000,paidAt:new Date('2026-11-20'),reversal:{reversedAt:now},receivable:{contract:{snapshot}}}],[{contract:{snapshot},amountCents:150000,dueAt:start,receipts:[{amountCents:100000}]}],start,end,now);
 assert.equal(rows.length,2);assert.equal(rows.reduce((s,r)=>s+r.contracted,0),970000);assert.equal(rows[0].renewalContracted,600000);assert.equal(rows[0].count,2);assert.equal(rows[0].gross,100000);assert.equal(rows[0].reversed,20000);assert.equal(rows[0].net,80000);assert.equal(rows[0].outstanding,50000);assert.equal(rows[0].overdue,50000);
});
test('unknown product retained and empty input yields no rows',()=>{
 assert.deepEqual(summarizeProducts([],[],[],start,end,now),[]);
 const rows=summarizeProducts([{snapshot:null,totalCents:123,proposal:{renewalOfId:null}}],[],[],start,end,now);
 assert.equal(rows[0].code,'UNCLASSIFIED');assert.equal(rows[0].contracted,123);
});
