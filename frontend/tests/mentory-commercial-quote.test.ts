import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculateCommercialQuote} from '../lib/mentory/commercial-quote';
const base={amountCents:360000,entryCents:0,minEntryCents:0,installments:6,maxInstallments:12,interestBps:0};
test('launch price in six installments',()=>assert.deepEqual(calculateCommercialQuote(base).payments.map(p=>p.amountCents),Array(6).fill(60000)));
test('entry and exact cent allocation',()=>{const q=calculateCommercialQuote({...base,entryCents:100001,installments:3});assert.equal(q.payments.reduce((s,p)=>s+p.amountCents,0)+q.entryCents,360000);assert.deepEqual(q.payments.map(p=>p.amountCents),[86667,86666,86666]);});
test('full entry requires no remaining installments',()=>assert.deepEqual(calculateCommercialQuote({...base,entryCents:360000,installments:0}).payments,[]));
test('invalid inputs',()=>{for(const patch of [{entryCents:-1},{entryCents:360001},{minEntryCents:1},{installments:0},{installments:13},{installments:1.5},{interestBps:1},{amountCents:NaN},{entryCents:360000},{amountCents:2,installments:3}])assert.throws(()=>calculateCommercialQuote({...base,...patch}));});
