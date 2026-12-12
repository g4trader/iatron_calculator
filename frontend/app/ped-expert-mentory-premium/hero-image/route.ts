import {readFile} from 'node:fs/promises';
import path from 'node:path';
export const dynamic='force-static';
export async function GET(){
 const encoded=await readFile(path.join(process.cwd(),'app/ped-expert-mentory-premium/hero-image.base64.txt'),'utf8');
 return new Response(Buffer.from(encoded.trim(),'base64'),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'}});
}
