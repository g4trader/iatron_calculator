import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialProductComposition,validateServiceComposition,hasEffectiveService,type ServiceGrant} from '../lib/mentory/commercial-service-composition';
test('current products grant only approved services',()=>{
 assert.deepEqual(initialProductComposition.MENTORY,['MENTORY','PCR','WHATSAPP_CLOSED']);
 assert.deepEqual(initialProductComposition.PCR,['PCR']);
 assert.deepEqual(initialProductComposition.WHATSAPP_CLOSED,['WHATSAPP_CLOSED']);
});
test('composition rejects empty, duplicate and unknown services',()=>{
 for(const value of [[],['PCR','PCR'],['ADMIN'],null,'PCR'])assert.equal(validateServiceComposition(value),null);
 assert.deepEqual(validateServiceComposition(['PCR','MENTORY']),['MENTORY','PCR']);
});
test('overlapping grants survive expiry or revocation of another source',()=>{
 const now=new Date('2026-12-02T12:00:00Z');
 const valid:ServiceGrant={service:'PCR',startsAt:new Date('2026-12-01'),endsAt:new Date('2027-01-01'),revokedAt:null};
 const expired={...valid,endsAt:now};
 const revoked={...valid,revokedAt:now};
 assert.equal(hasEffectiveService([expired,revoked,valid],'PCR',now),true);
 assert.equal(hasEffectiveService([expired,revoked],'PCR',now),false);
 assert.equal(hasEffectiveService([valid],'MENTORY',now),false);
 assert.equal(hasEffectiveService([{...valid,startsAt:new Date('2027-01-01')}],'PCR',now),false);
});
