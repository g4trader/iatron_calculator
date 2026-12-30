import {test} from 'node:test';
import assert from 'node:assert/strict';
import {proposalFilters,proposalListUrl,proposalTitle} from '../lib/mentory/commercial-proposal-view';
import {accountPublicOrigin} from '../lib/account-public-origin';
test('proposal details never become a hidden list filter; empty parameters omitted',()=>{
 const f=proposalFilters({proposal:'p123',application:'',status:'SENT',q:' Maria ',page:'3'});
 assert.equal(f.proposal,'p123');
 assert.equal(proposalListUrl(f,3),'status=SENT&q=Maria&page=3');
 assert.equal(proposalListUrl(proposalFilters({application:'',status:'invalid'})),'');
});
test('date filters include all of the final day in Brazil',()=>{
 const f=proposalFilters({from:'2026-12-30',until:'2026-12-30'});
 assert.equal(f.start?.toISOString(),'2026-12-30T03:00:00.000Z');
 assert.equal(f.end?.toISOString(),'2026-12-31T03:00:00.000Z');
 assert.equal(f.invalidPeriod,false);
 assert.equal(proposalFilters({from:'2026-12-31',until:'2026-12-30'}).invalidPeriod,true);
 assert.equal(proposalFilters({from:'2026-02-30'}).invalidPeriod,true);
});
test('uses applicant name instead of email and gracefully falls back',()=>{
 assert.equal(proposalTitle({name:' Maria '},'Other','e@example.test'),'Maria');
 assert.equal(proposalTitle({},'Other','e@example.test'),'Other');
 assert.equal(proposalTitle(null,null,'e@example.test'),'e@example.test');
});
test('production account links ignore wrong or missing auth host',()=>{
 assert.equal(accountPublicOrigin({VERCEL_ENV:'production',AUTH_URL:'https://frontend-two-lovat-72.vercel.app'}),'https://pediatron.com.br');
 assert.equal(accountPublicOrigin({IATRON_ENV:'production'}),'https://pediatron.com.br');
 assert.equal(accountPublicOrigin({IATRON_ENV:'ci',NODE_ENV:'production',AUTH_URL:'http://127.0.0.1:3000'}),'http://127.0.0.1:3000');
});
