import {test} from 'node:test';
import assert from 'node:assert/strict';
import {manualOptions,planManualAccess,type LegacyRecord} from '../lib/mentory/manual-access-policy';
const now=new Date('2026-12-21T15:00:00Z');
const past=new Date('2026-12-17T15:00:00Z');
const future=new Date('2026-12-31T15:00:00Z');
const trial:LegacyRecord={id:'trial',status:'ACTIVE',startedAt:new Date('2026-11-17T15:00:00Z'),expiresAt:past,renewalTermsVersion:'manual-trial-v1',priceCents:0,enrollment:{status:'ACTIVE'}};
const paid:LegacyRecord={...trial,id:'paid',renewalTermsVersion:'manual-commercial-v1',priceCents:600000};
const base={mode:'courtesy' as const,days:30,reason:'Cortesia autorizada',renew:true,selected:trial,expectedExpiresAt:past.toISOString(),current:[],commercialCoverage:false,now};
test('expired 30-day trial offers trial or courtesy and starts a fresh free period',()=>{
 assert.deepEqual(manualOptions(trial,now),['trial','courtesy']);
 for(const mode of ['trial','courtesy'] as const)assert.deepEqual(planManualAccess({...base,mode}),{ok:true,operation:'create',startsAt:now,expiresAt:new Date('2027-01-20T15:00:00Z')});
});
test('explicit expired status is eligible but cancelled or missing enrollment is not',()=>{
 const expired={...trial,status:'EXPIRED',enrollment:{status:'EXPIRED'}};
 assert.deepEqual(manualOptions(expired,now),['trial','courtesy']);
 for(const record of [{...trial,status:'CANCELED'},{...trial,enrollment:{status:'CANCELED'}},{...trial,enrollment:null}])assert.deepEqual(manualOptions(record,now),[]);
});
test('active free access extends remaining time without a new overlapping grant',()=>{
 const active={...trial,expiresAt:future};
 assert.deepEqual(planManualAccess({...base,mode:'trial',selected:active,expectedExpiresAt:future.toISOString(),current:[active]}),{ok:true,operation:'extend',startsAt:trial.startedAt,expiresAt:new Date('2027-01-30T15:00:00Z')});
 assert.equal(planManualAccess({...base,selected:active,expectedExpiresAt:future.toISOString(),current:[active]}).ok,false);
});
test('active paid access cannot be converted to free while expired paid can receive courtesy only',()=>{
 const active={...paid,expiresAt:future};
 assert.deepEqual(manualOptions(active,now),['commercial']);
 assert.deepEqual(manualOptions(paid,now),['courtesy']);
 assert.equal(planManualAccess({...base,selected:active,expectedExpiresAt:future.toISOString(),current:[active]}).ok,false);
 assert.equal(planManualAccess({...base,selected:paid,mode:'trial'}).ok,false);
});
test('new manual access is blocked if another access is active or commercial coverage exists',()=>{
 assert.equal(planManualAccess({...base,renew:false,selected:null,current:[{...trial,expiresAt:future}]}).ok,false);
 assert.equal(planManualAccess({...base,commercialCoverage:true}).ok,false);
 assert.equal(planManualAccess({...base,current:[{...trial,id:'another',expiresAt:future}]}).ok,false);
 assert.deepEqual(planManualAccess({...base,renew:false,selected:null}),{ok:true,operation:'create',startsAt:now,expiresAt:new Date('2027-01-20T15:00:00Z')});
});
test('stale renewal selection, invalid duration and missing reason fail closed',()=>{
 for(const invalid of [{expectedExpiresAt:future.toISOString()},{selected:null},{days:0},{days:731},{days:1.5},{reason:'isento'}])assert.equal(planManualAccess({...base,...invalid}).ok,false);
});
