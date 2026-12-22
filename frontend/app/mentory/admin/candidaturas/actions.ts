'use server';
import {revalidatePath} from 'next/cache';
import {moveApplication} from '@/lib/mentory/application-movement';

export async function moveCandidate(id:string,revision:number,target:string){
 const result=await moveApplication(id,revision,target);
 if(result.ok){
  revalidatePath('/mentory/admin/candidaturas');
  revalidatePath('/mentory/admin/candidaturas/'+encodeURIComponent(id));
 }
 return result;
}
