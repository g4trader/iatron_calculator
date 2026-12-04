import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renewalPeriod} from '../lib/mentory/commercial-renewal-period';
test('early mentorship renewal preserves annual PCR and six-month WhatsApp',()=>{
 const now=new Date('2027-06-01T12:00:00Z');
 const main=renewalPeriod(now,new Date('2027-07-01T12:00:00Z'),6)!;
 const pcr=renewalPeriod(main.startsAt,new Date('2028-01-01T12:00:00Z'),12)!;
 const whatsapp=renewalPeriod(main.startsAt,new Date('2027-07-01T12:00:00Z'),6)!;
 assert.equal(main.endsAt.toISOString(),'2028-01-01T12:00:00.000Z');
 assert.equal(pcr.startsAt.toISOString(),'2028-01-01T12:00:00.000Z');
 assert.equal(pcr.endsAt.toISOString(),'2029-01-01T12:00:00.000Z');
 assert.deepEqual(whatsapp,main);
});
test('expired mentorship starts now while unexpired PCR remains cumulative',()=>{
 const now=new Date('2027-09-01T12:00:00Z');
 const main=renewalPeriod(now,new Date('2027-07-01T12:00:00Z'),6)!;
 assert.deepEqual(main.startsAt,now);
 assert.equal(renewalPeriod(main.startsAt,new Date('2028-01-01T12:00:00Z'),12)!.endsAt.toISOString(),'2029-01-01T12:00:00.000Z');
 assert.deepEqual(renewalPeriod(main.startsAt,new Date('2027-07-01T12:00:00Z'),6),main);
});
