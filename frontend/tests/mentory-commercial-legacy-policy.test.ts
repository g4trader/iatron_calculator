import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allowsLegacyCommercialAccess} from '../lib/mentory/commercial-legacy-policy';
test('legacy route rejects new sales even for paid customers',()=>assert.equal(allowsLegacyCommercialAccess(false,true),false));
test('legacy route rejects trial conversion and unqualified renewals',()=>assert.equal(allowsLegacyCommercialAccess(true,false),false));
test('legacy route permits active paid legacy renewal only',()=>assert.equal(allowsLegacyCommercialAccess(true,true),true));
test('legacy route requires explicit boolean renewal',()=>assert.equal(allowsLegacyCommercialAccess('true',true),false));
