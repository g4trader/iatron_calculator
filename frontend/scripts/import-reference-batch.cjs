// Private, idempotent source import. No source bytes in Git or logs.
const {PrismaClient}=require("@prisma/client");
const {createHash}=require("node:crypto");
const {brotliDecompressSync}=require("node:zlib");
const manifest=require("../lib/clinical-reference-manifest.json");
const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
const hash=x=>"sha256:"+createHash("sha256").update(canonical(x)).digest("hex");
async function main(){
 if(process.env.VERCEL_ENV!=="production")return;
 const chunks=Array.from({length:10},(_,i)=>process.env["CLINICAL_REFERENCE_BATCH_"+i]||"").join("");
 if(!chunks||chunks==="disabled")return;
 const rows=JSON.parse(brotliDecompressSync(Buffer.from(chunks,"base64"),{maxOutputLength:1048576}).toString("utf8"));
 if(!Array.isArray(rows)||!rows.length||rows.length>manifest.length)throw Error("Invalid source batch");
 const ids=new Set();
 const values=rows.map(r=>{
  const version=hash(r.payload),index=manifest.find(i=>i.recordId===r.recordId&&i.version===version);
  if(!index||r.payload.sourceSha256!==index.sourceSha256||ids.has(r.recordId))throw Error("Source mismatch");
  ids.add(r.recordId);
  return {recordId:r.recordId,version,sourceSha256:index.sourceSha256,payload:r.payload};
 });
 const p=new PrismaClient();
 try{
  await p.$transaction(async tx=>{for(const r of values){const old=await tx.clinicalSourceVersion.findUnique({where:{recordId_version:{recordId:r.recordId,version:r.version}}});if(old){if(hash(old.payload)!==r.version||old.sourceSha256!==r.sourceSha256)throw Error("Stored source mismatch");}else await tx.clinicalSourceVersion.create({data:r});}},{timeout:30000});
  const total=await p.clinicalSourceVersion.count({where:{OR:manifest.map(x=>({recordId:x.recordId,version:x.version}))}});
  console.log("Clinical reference import verified: "+total+"/"+manifest.length+" source versions. No approvals created.");
 }finally{await p.$disconnect();}
}
main().catch(()=>{console.error("Private clinical source import failed; no source data logged.");process.exitCode=1;});
