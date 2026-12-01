import test from 'node:test';
import assert from 'node:assert/strict';
import onboarding from '../lib/mentory/onboarding-v1.reviewed.json';
import application from '../lib/mentory/application-v1.reviewed.json';
import {validateAnswers,type FormVersion} from '../lib/mentory/form-engine';
for(const raw of [onboarding,application]){
 const form=raw as FormVersion;
 test(form.key+' reviewed definition integrity',()=>{
  assert.equal(form.status,'draft');
  assert.equal(new Set(form.questions.map(q=>q.id)).size,form.questions.length);
  for(const q of form.questions){
   assert.ok(q.label.trim());
   if(q.kind==='single'||q.kind==='multiple'){assert.ok(q.options?.length);assert.equal(new Set(q.options).size,q.options?.length);}
   if(q.sensitive)assert.equal(q.required,false);
  }
  for(const id of ['name','email','whatsapp','crm','city','authorization'])assert.equal(form.questions.find(q=>q.id===id)?.required,true);
  assert.ok(validateAnswers(form,{},true).errors._form);
  const answers={name:'Teste',email:'teste@example.invalid',whatsapp:'00000000000',crm:'Teste',city:'Teste',authorization:true};
  assert.deepEqual(Object.keys(validateAnswers({...form,status:'published'},answers,true).errors),[]);
 });
}
test('case sharing remains optional',()=>assert.equal(onboarding.questions.find(q=>q.id==='anonymous_case_consent')?.required,false));
