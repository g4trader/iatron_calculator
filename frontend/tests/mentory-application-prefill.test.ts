import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applicationPrefill} from '../lib/mentory/application-prefill';
import type {Question} from '../lib/mentory/form-engine';
import application from '../lib/mentory/application-v1.draft.json';
import onboarding from '../lib/mentory/onboarding-v1.draft.json';
const source=application.questions as Question[],target=onboarding.questions as Question[];
test('copies compatible values and converts workplace to multiple choice',()=>{
 assert.deepEqual(applicationPrefill({city:'Porto Alegre, RS',shifts:'Nenhum',workplace:'Ambulatório',hours:'2 a 3 horas'},source,target),{city:'Porto Alegre, RS',shifts:'Nenhum no momento',workplace:['Ambulatório'],hours:'2 a 3 horas'});
});
test('does not infer incompatible choices or transfer consent, clinical narrative or investment',()=>{
 assert.deepEqual(applicationPrefill({graduation:'Menos de 2 anos',occupation:'Pediatra',authorization:true,case:'relato',investment:'Até R$ 4.000',email:'x@example.com'},source,target),{});
});
test('rejects invalid choices and sensitive definitions',()=>{
 assert.deepEqual(applicationPrefill({hours:'invalid',city:'X'},source,target.map(q=>q.id==='city'?{...q,sensitive:true}:q)),{});
});
test('rejects invalid answer containers',()=>{for(const v of [null,[],42,'text'])assert.deepEqual(applicationPrefill(v,source,target),{});});
