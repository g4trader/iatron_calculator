// One-time private import of the supplied workbook, validated against existing fingerprints.
// Never print or commit the original clinical values, and never create a review event.
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {brotliDecompressSync}=require("node:zlib");
const {PrismaClient}=require("@prisma/client");
const sha=x=>createHash("sha256").update(x).digest("hex");
const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
const fingerprint=fields=>sha(JSON.stringify(Object.fromEntries(Object.keys(fields).sort().map(k=>[k,fields[k]]))));
const match=Object.fromEntries(Array.from(fs.readFileSync(path.join(__dirname,"../lib/clinical-medication-source.ts"),"utf8").matchAll(/"(\d+)": "([a-f0-9]{64})"/g),m=>[m[1],m[2]]));
function exact(payload,record){
 return payload&&payload.sheet==="Fichas"&&payload.row===record.row&&payload.fields&&Object.keys(payload.fields).length===11&&fingerprint(payload.fields)===match[record.recordId];
}
async function main(){
 if(process.env.VERCEL_ENV!=="production")return;
 const raw=process.env.CLINICAL_MEDICATION_IMPORT;
 if(!raw||raw==="disabled")return;
 const data=JSON.parse(brotliDecompressSync(Buffer.from(raw,"base64"),{maxOutputLength:1048576}).toString("utf8"));
 if(data.sourceSha256!=="54e81afad928e9944cb180e4ffa8b3165a1cf27a1ebd1b67e4c9abea7d484f3e"||Object.keys(match).length!==69||!Array.isArray(data.records)||data.records.length!==69)throw Error("Invalid workbook fingerprint");
 const ids=new Set();
 for(const r of data.records){
 if(r.recordId!==String(r.row)||ids.has(r.recordId)||!match[r.recordId]||!r.fields||Object.keys(r.fields).length!==11||Object.values(r.fields).some(v=>typeof v!=="string"&&v!==null)||fingerprint(r.fields)!==match[r.recordId])throw Error("Source row mismatch");
 ids.add(r.recordId);
 }
 const p=new PrismaClient();
 let reused=0,inserted=0;const states={};
 try{
  await p.$transaction(async tx=>{
   const rows=await tx.clinicalSourceVersion.findMany({where:{recordId:{in:Array.from(ids)}},orderBy:[{importedAt:"desc"},{version:"desc"}]});
   const reviews=await tx.clinicalReviewEvent.findMany({where:{recordId:{in:Array.from(ids)}},orderBy:[{reviewedAt:"desc"},{id:"desc"}]});
   for(const r of data.records){
    const current=rows.find(x=>x.recordId===r.recordId&&/^sha256:[0-9a-f]{64}$/.test(x.version)&&exact(x.payload,r));
    if(current){reused++;const status=reviews.find(x=>x.recordId===current.recordId&&x.version===current.version)?.state??"pending_review";states[status]=(states[status]??0)+1;continue;}
    const payload={source:"Base-Conhecimento-Pediatria-Doses (2).xlsx",sheet:"Fichas",row:r.row,fields:r.fields};
    await tx.clinicalSourceVersion.create({data:{recordId:r.recordId,version:"sha256:"+sha(canonical(payload)),sourceSha256:data.sourceSha256,payload}});
    inserted++;states.pending_review=(states.pending_review??0)+1;
   }
  },{timeout:45000});
  if(reused+inserted!==69)throw Error("Incomplete source import");
  console.log("Medication source import verified: 69/69 original fichas; existing="+reused+"; imported="+inserted+"; review states="+JSON.stringify(states));
 }finally{await p.$disconnect();}
}
main().catch(()=>{console.error("Private medication source import failed; no source values logged.");process.exitCode=1;});
