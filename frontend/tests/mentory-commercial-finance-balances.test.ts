import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeReceivables} from '../lib/mentory/commercial-finance-balances';
const now=new Date('2026-12-05T00:00:00Z');
const past=new Date('2026-12-04T00:00:00Z');
const future=new Date('2026-12-06T00:00:00Z');
test('empty portfolio has zero balances and ratio',()=>{assert.deepEqual(summarizeReceivables([],now),{outstanding:0,overdue:0,openCount:0,overdueCount:0,settledCount:0,overdueRateBps:0,upcoming:0});});
test('partial payment reduces overdue balance and settled installments are excluded',()=>{assert.deepEqual(summarizeReceivables([{amountCents:10000,dueAt:past,receipts:[{amountCents:4000}]},{amountCents:4000,dueAt:future,receipts:[]},{amountCents:2000,dueAt:past,receipts:[{amountCents:2000}]}],now),{outstanding:10000,overdue:6000,openCount:2,overdueCount:1,settledCount:1,overdueRateBps:6000,upcoming:4000});});
test('installment due exactly now is not yet overdue',()=>{assert.equal(summarizeReceivables([{amountCents:100,dueAt:now,receipts:[]}],now).overdue,0);});
