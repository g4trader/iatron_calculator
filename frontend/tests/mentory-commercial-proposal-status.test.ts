import test from 'node:test';
import assert from 'node:assert/strict';
import {canTransitionProposal} from '../lib/mentory/commercial-proposal-status';
const now=new Date('2026-12-02T12:00:00Z'),future=new Date('2026-12-03T12:00:00Z'),past=new Date('2026-12-01T12:00:00Z');
test('all proposal transitions',()=>{const states=['DRAFT','SENT','ACCEPTED','REJECTED','CANCELLED'];const allowed=['DRAFT:SENT','DRAFT:CANCELLED','SENT:ACCEPTED','SENT:REJECTED','SENT:CANCELLED'];for(const from of states)for(const to of states)assert.equal(canTransitionProposal(from,to,future,now),allowed.includes(from+':'+to));});
test('expiry blocks sending and acceptance but allows closure',()=>{assert.equal(canTransitionProposal('DRAFT','SENT',past,now),false);assert.equal(canTransitionProposal('SENT','ACCEPTED',now,now),false);assert.equal(canTransitionProposal('SENT','REJECTED',past,now),true);assert.equal(canTransitionProposal('DRAFT','CANCELLED',past,now),true);});
test('unknown states rejected',()=>assert.equal(canTransitionProposal('constructor','SENT',future,now),false));
