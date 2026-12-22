import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCommercialMoney,commercialDateEnd,usableCondition,isV1PaymentMethod,isCurrentWindow} from '../lib/mentory/commercial-v1-policy';
test('valid BRL values and exact cent arithmetic',()=>{
 for(const [input,output] of [['6.000,00',600000],['3600,00',360000],['249.00',24900],['0',0],['0,01',1],['499,9',49990]] as const)assert.equal(parseCommercialMoney(input),output);
 for(const input of ['','0.001','1,2,3','-1','1e4','2.147.483.648,00','21474836,48','1.000.00','R$ 10',null])assert.equal(parseCommercialMoney(input),null);
});
test('calendar validation and local end of day',()=>{
 assert.equal(commercialDateEnd('2026-12-22')?.toISOString(),'2026-12-23T02:59:59.000Z');
 for(const d of ['2026-02-30','2026-13-01','2026-1-01',''])assert.equal(commercialDateEnd(d),null);
});
test('V1 eligibility excludes disabled and expired conditions and insufficient prices',()=>{
 const now=new Date('2026-12-22T12:00:00Z');
 const base={active:true,method:'PIX',interestBps:0,maxInstallments:1,minEntryCents:0,startsAt:new Date('2026-12-01'),endsAt:null};
 assert.equal(usableCondition(base,now,24900),true);
 assert.equal(usableCondition({...base,method:'CREDIT_CARD'},now,24900),true);
 for(const patch of [{active:false},{method:'BOLETO'},{method:'BANK_TRANSFER'},{interestBps:1},{endsAt:now},{startsAt:new Date('2026-12-23')},{minEntryCents:25000}])assert.equal(usableCondition({...base,...patch},now,24900),false);
 assert.equal(usableCondition(base,now,undefined),false);
 assert.equal(isV1PaymentMethod('PIX'),true);
 assert.equal(isV1PaymentMethod('BOLETO'),false);
 assert.equal(isCurrentWindow({startsAt:null,endsAt:now},now),false);
});
