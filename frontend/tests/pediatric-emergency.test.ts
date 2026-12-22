import assert from "node:assert/strict";
import {test} from "node:test";
import {createHash} from "node:crypto";
import {pediatricEmergencyIndex,selectPediatricEmergency,type PediatricSelection} from "../lib/pediatric-emergency";
import manifest from "../lib/clinical-reference-manifest.json";
import type {ReferenceIndex,ReferencePayload} from "../lib/clinical-reference-types";

const pediatric="Dose pediátrica: exemplo sintético para estudo.";
const adult="Adultos: trecho que não deve chegar ao aluno.";
const hash=(text:string)=>createHash("sha256").update(text).digest("hex");
const source={index:{recordId:"emergency:test",version:"version-test",kind:"emergency",title:"Fonte privada",source:"Informação privada",sourceSha256:"sha-source"} as ReferenceIndex,status:"pending_review",payload:{kind:"emergency",title:"Fonte privada",source:"Informação privada",sourceSha256:"sha-source",pageStart:8,pageEnd:9,topics:[{title:"Trecho original",items:[{title:"Trecho",pages:[8],text:adult+"\n"+pediatric+"\n"}]}]} as ReferencePayload};
const entry:PediatricSelection={id:"ped-test",category:"Categoria",condition:"Condição",medication:"Medicamento",recordId:"emergency:test",version:"version-test",spans:[{offset:1,length:1,sha256:hash(pediatric),label:"Posologia pediátrica"}]};
test("student DTO contains only pinned pediatric excerpt with no source metadata",()=>{
 const cards=selectPediatricEmergency([source],"documentary",[entry]);
 assert.deepEqual(cards,[{id:"ped-test",category:"Categoria",condition:"Condição",medication:"Medicamento",content:[{label:"Posologia pediátrica",text:"exemplo sintético para estudo."}]}]);
 assert.doesNotMatch(JSON.stringify(cards),/adult|source|página|page|recordId|version|Trecho original/i);
});
test("invalid source version, excerpt, adult selection and review state fail closed",()=>{
 for(const wrong of [{...entry,version:"wrong"},{...entry,spans:[{...entry.spans[0],sha256:"wrong"}]},{...entry,spans:[{...entry.spans[0],offset:0,sha256:hash(adult)}]},{...entry,spans:[{...entry.spans[0],length:8}]}])assert.deepEqual(selectPediatricEmergency([source],"documentary",[wrong]),[]);
 for(const status of ["revoked","not_synced","correction_required"]) assert.deepEqual(selectPediatricEmergency([{...source,status}],"documentary",[entry]),[]);
 assert.deepEqual(selectPediatricEmergency([source],"homologated",[entry]),[]);
 assert.equal(selectPediatricEmergency([{...source,status:"clinical_homologated"}],"homologated",[entry]).length,1);
});
test("all pediatric index selections refer to existing exact source versions and distinct IDs",()=>{
 assert.equal(new Set(pediatricEmergencyIndex.map(e=>e.id)).size,pediatricEmergencyIndex.length);
 assert.ok(pediatricEmergencyIndex.length>0);
 for(const selection of pediatricEmergencyIndex){
  assert.ok(manifest.some(m=>m.kind==="emergency"&&m.recordId===selection.recordId&&m.version===selection.version));
  assert.ok(selection.spans.every(s=>s.length>0&&s.offset>=0&&/^[a-f0-9]{64}$/.test(s.sha256)));
 }
});
