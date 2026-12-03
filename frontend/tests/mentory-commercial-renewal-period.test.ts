import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renewalPeriod} from '../lib/mentory/commercial-renewal-period';
const now=new Date('2026-12-03T12:00:00Z');
test('early renewal preserves remaining access',()=>{
 const p=renewalPeriod(now,new Date('2027-01-31T12:00:00Z'),6);
 assert.equal(p?.startsAt.toISOString(),'2027-01-31T12:00:00.000Z');
 assert.equal(p?.endsAt.toISOString(),'2027-07-31T12:00:00.000Z');
});
test('expired subscription starts at reactivation',()=>{
 const p=renewalPeriod(now,new Date('2026-11-30T12:00:00Z'),6);
 assert.equal(p?.startsAt.toISOString(),now.toISOString());
 assert.equal(p?.endsAt.toISOString(),'2027-06-03T12:00:00.000Z');
});
test('month end clamps to valid calendar date',()=>{
 assert.equal(renewalPeriod(now,new Date('2027-01-31T12:00:00Z'),1)?.endsAt.toISOString(),'2027-02-28T12:00:00.000Z');
});
test('invalid duration and dates are rejected',()=>{
 for(const m of [0,-1,1.5,121,NaN])assert.equal(renewalPeriod(now,null,m),null);
 assert.equal(renewalPeriod(new Date(NaN),null,6),null);
 assert.equal(renewalPeriod(now,new Date(NaN),6),null);
});
