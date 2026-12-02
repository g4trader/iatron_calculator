import {test} from 'node:test';
import assert from 'node:assert/strict';
import {commercialDiscount,mentoryProduct,mentoryListPrice,mentoryLaunchOffer} from '../lib/mentory/commercial-catalog';
test('approved launch pricing',()=>{
 assert.equal(mentoryProduct.accessMonths,6);
 assert.equal(mentoryListPrice.amountCents,600000);
 assert.equal(mentoryLaunchOffer.amountCents,360000);
 assert.deepEqual(commercialDiscount(600000,360000),{discountCents:240000,discountPercent:40});
});
test('rejects invalid monetary amounts',()=>{
 for(const [a,b] of [[0,0],[600000,-1],[600000,600001],[1.5,1],[NaN,0],[Infinity,0]]) assert.throws(()=>commercialDiscount(a,b));
 assert.deepEqual(commercialDiscount(600000,600000),{discountCents:0,discountPercent:0});
});
