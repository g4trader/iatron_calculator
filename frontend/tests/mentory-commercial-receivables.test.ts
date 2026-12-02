import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReceivables} from '../lib/mentory/commercial-receivables';
const snapshot={totalCents:360000,entryCents:60000,payments:Array.from({length:6},(_,i)=>({number:i+1,amountCents:50000}))};
const dates=['2026-12-02','2027-01-02','2027-02-02','2027-03-02','2027-04-02','2027-05-02','2027-06-02'];
test('entry and installments reconcile exactly',()=>{const rows=buildReceivables(snapshot,360000,dates);assert.ok(rows);assert.equal(rows.length,7);assert.equal(rows[0].sequence,0);assert.equal(rows.reduce((s,r)=>s+r.amountCents,0),360000);});
test('reject invalid schedules and amounts',()=>{assert.equal(buildReceivables(snapshot,360000,dates.slice(1)),null);assert.equal(buildReceivables(snapshot,360000,[...dates].reverse()),null);assert.equal(buildReceivables(snapshot,360000,['2026-11-31',...dates.slice(1)]),null);assert.equal(buildReceivables({...snapshot,entryCents:59999},360000,dates),null);});
test('full upfront payment',()=>{const rows=buildReceivables({totalCents:360000,entryCents:360000,payments:[]},360000,[dates[0]]);assert.equal(rows?.length,1);assert.equal(rows?.[0].amountCents,360000);});
