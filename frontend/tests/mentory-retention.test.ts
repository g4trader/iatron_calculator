import test from 'node:test';
import assert from 'node:assert/strict';
import {retentionDeadline,eligibleForRetentionReview} from '../lib/mentory/retention-policy';
test('calendar month deadline clamps leap day',()=>assert.equal(retentionDeadline('unsuccessfulApplication',new Date('2024-02-29T12:00:00Z')).toISOString(),'2025-02-28T12:00:00.000Z'));
test('review requires reliable closure and no legal hold',()=>{
 const closed=new Date('2024-12-01T00:00:00Z'),now=new Date('2026-12-01T00:00:00Z');
 assert.equal(eligibleForRetentionReview('support',closed,now,false),true);
 assert.equal(eligibleForRetentionReview('support',closed,now,true),false);
 assert.equal(eligibleForRetentionReview('support',null,now,false),false);
 assert.equal(eligibleForRetentionReview('support',closed,new Date(now.getTime()-1),false),false);
 assert.equal(eligibleForRetentionReview('financialContract',closed,now,false),false);
 assert.equal(eligibleForRetentionReview('support',new Date(NaN),now,false),false);
});
