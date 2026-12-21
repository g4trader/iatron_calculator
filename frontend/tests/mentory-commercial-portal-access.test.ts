import {test} from 'node:test';
import assert from 'node:assert/strict';
import {portalMentoryState,type LegacyAccess,type CommercialAccess} from '../lib/mentory/portal-access-state';
const now=new Date('2026-12-21T15:00:00Z');
const before=new Date('2026-12-01T15:00:00Z');
const earlier=new Date('2026-11-01T15:00:00Z');
const after=new Date('2027-01-01T15:00:00Z');
const trial:LegacyAccess={status:'ACTIVE',startedAt:earlier,expiresAt:before,renewalTermsVersion:'manual-trial-30d',enrollment:{status:'ACTIVE'}};
const paid:CommercialAccess={startsAt:before,endsAt:after,revokedAt:null,subscription:{startsAt:before,revokedAt:null,contract:{status:'FORMALIZED'}}};
test('expired trial, including exact boundary and explicit expired status',()=>{
 for(const sub of [trial,{...trial,expiresAt:now},{...trial,status:'EXPIRED',enrollment:{status:'EXPIRED'}}])
  assert.deepEqual(portalMentoryState(true,[sub],[],now),{kind:'expired',date:sub.expiresAt,trial:true});
});
test('active legacy and active commercial take precedence over expired trial',()=>{
 assert.deepEqual(portalMentoryState(true,[trial,{...trial,expiresAt:after}],[],now),{kind:'active',date:after,legacyActive:true});
 assert.deepEqual(portalMentoryState(false,[trial],[paid],now),{kind:'active',date:after,legacyActive:false});
});
test('paid expiry distinguished from trial',()=>{
 assert.deepEqual(portalMentoryState(false,[],[{...paid,startsAt:earlier,endsAt:before,subscription:{...paid.subscription,startsAt:earlier}}],now),{kind:'expired',date:before,trial:false});
 assert.deepEqual(portalMentoryState(true,[{...trial,renewalTermsVersion:'manual-commercial-v1'}],[],now),{kind:'expired',date:before,trial:false});
});
test('future coverage and pending access are not called expired',()=>{
 assert.deepEqual(portalMentoryState(false,[trial],[{...paid,startsAt:after,endsAt:new Date('2027-02-01')}],now),{kind:'scheduled',date:after});
 assert.deepEqual(portalMentoryState(true,[{...trial,status:'PENDING'}],[],now),{kind:'pending'});
});
test('revoked, cancelled or missing grants never activate',()=>{
 assert.deepEqual(portalMentoryState(false,[],[{...paid,revokedAt:before}],now),{kind:'inactive'});
 assert.deepEqual(portalMentoryState(true,[{...trial,status:'CANCELED'}],[],now),{kind:'inactive'});
 assert.deepEqual(portalMentoryState(false,[{...trial,expiresAt:after}],[],now),{kind:'inactive'});
 assert.deepEqual(portalMentoryState(false,[],[],now),{kind:'new'});
});
