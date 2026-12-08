import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reminderIdentity,reminderDay} from '../lib/mentory/reminder-policy';
const expiry=new Date('2026-12-31T18:00:00Z');
test('identity normalizes recipient and separates user, expiry and event',()=>{
 const key=reminderIdentity('u1',expiry,7,' A@EXAMPLE.COM ');
 assert.equal(key,reminderIdentity('u1',expiry,7,'a@example.com'));
 assert.notEqual(key,reminderIdentity('u2',expiry,7,'a@example.com'));
 assert.notEqual(key,reminderIdentity('u1',expiry,1,'a@example.com'));
 assert.notEqual(key,reminderIdentity('u1',new Date(expiry.getTime()+1),7,'a@example.com'));
});
test('eligibility preserves existing UTC schedule',()=>{
 assert.equal(reminderDay(expiry,new Date('2026-12-01T23:59:00Z')),30);
 assert.equal(reminderDay(expiry,new Date('2026-12-24T00:00:00Z')),7);
 assert.equal(reminderDay(expiry,new Date('2026-12-31T00:00:00Z')),0);
 assert.equal(reminderDay(expiry,new Date('2026-12-30T00:00:00Z')),1);
 assert.equal(reminderDay(expiry,new Date('2026-12-29T00:00:00Z')),null);
});
