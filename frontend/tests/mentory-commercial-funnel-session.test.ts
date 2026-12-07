import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validFunnelSession,validNavigationStep,navigationSteps} from '../lib/mentory/funnel-session';
test('accepts valid random session identifier',()=>assert.equal(validFunnelSession('12345678-1234-4234-8234-123456789abc'),true));
test('rejects invalid session identifiers',()=>{for(const value of [null,undefined,123,'','person@example.com','12345678-1234-1234-8234-123456789abc'])assert.equal(validFunnelSession(value),false);});
test('accepts only allowed navigation steps',()=>{for(const step of navigationSteps)assert.equal(validNavigationStep(step),true);for(const step of ['mentory_application_received','contract_formalized','unknown',null,{}])assert.equal(validNavigationStep(step),false);});
