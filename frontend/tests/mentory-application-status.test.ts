import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applicationStatuses,allowedApplicationTransitions,canTransitionApplication,isApplicationStatus} from '../lib/mentory/application-status';
test('all states are recognized and invalid values fail closed',()=>{for(const s of applicationStatuses)assert.equal(isApplicationStatus(s),true);for(const s of [null,undefined,'__proto__','approved',{},42]){assert.equal(isApplicationStatus(s),false);assert.deepEqual(allowedApplicationTransitions(s),[]);assert.equal(canTransitionApplication(s,'APPROVED'),false);}});
test('new application must enter review before approval',()=>{assert.equal(canTransitionApplication('NEW','IN_REVIEW'),true);assert.equal(canTransitionApplication('NEW','APPROVED'),false);});
test('enrollment requires approval and independently verified enrollment',()=>{for(const s of applicationStatuses){assert.equal(canTransitionApplication(s,'ENROLLED'),false);assert.equal(canTransitionApplication(s,'ENROLLED',true),s==='APPROVED');}});
test('terminal states cannot transition',()=>{for(const s of ['ENROLLED','REJECTED','WITHDRAWN'])for(const to of applicationStatuses)assert.equal(canTransitionApplication(s,to,true),false);});
test('no self transitions and no unknown destinations',()=>{for(const s of applicationStatuses){assert.equal(canTransitionApplication(s,s,true),false);assert.equal(canTransitionApplication(s,'UNKNOWN',true),false);}});
test('review and negotiation allow legitimate returns',()=>{assert.equal(canTransitionApplication('INTERVIEW','IN_REVIEW'),true);assert.equal(canTransitionApplication('APPROVED','NEGOTIATION'),true);assert.equal(canTransitionApplication('NEGOTIATION','APPROVED'),true);});
