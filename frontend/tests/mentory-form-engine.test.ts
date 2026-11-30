import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAnswers, type FormVersion } from '../lib/mentory/form-engine';
const form: FormVersion = { key:'onboarding', version:1, status:'published', questions:[
{id:'name',label:'Nome',kind:'text',required:true},
{id:'confidence',label:'Segurança',kind:'scale',required:true},
{id:'topics',label:'Temas',kind:'multiple',required:false,options:['A','B']},
{id:'privacy',label:'Ciência',kind:'consent',required:true}
]};
test('partial draft permits missing required fields',()=>assert.equal(Object.keys(validateAnswers(form,{}).errors).length,0));
test('submission requires mandatory fields and acknowledgement',()=>assert.deepEqual(Object.keys(validateAnswers(form,{privacy:false},true).errors).sort(),['confidence','name','privacy']));
test('zero is a valid scale answer',()=>assert.equal(Object.keys(validateAnswers(form,{name:'Aluno',confidence:0,privacy:true},true).errors).length,0));
test('rejects unknown fields and invalid choices',()=>assert.deepEqual(Object.keys(validateAnswers(form,{extra:'x',topics:['C'],confidence:6}).errors).sort(),['_form','confidence','topics']));
test('draft versions cannot be submitted',()=>assert.ok(validateAnswers({...form,status:'draft'},{},true).errors._form));
test('rejects duplicate selections',()=>assert.ok(validateAnswers(form,{topics:['A','A']}).errors.topics));
