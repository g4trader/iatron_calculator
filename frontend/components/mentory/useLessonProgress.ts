'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {studyPosition,STUDY_SAVE_INTERVAL_MS} from '@/lib/mentory/learning-progress';

// The current position lives in a ref to avoid a network request on every
// timeupdate. Only one request is in flight; explicit completion is queued.
export function useLessonProgress(id:string,enabled:boolean,duration:number,initialPosition:number,initialCompleted:boolean){
 const router=useRouter();
 const position=useRef(studyPosition(initialPosition,duration));
 const lastSaved=useRef(position.current);
 const completion=useRef<boolean|undefined>(undefined);
 const completedRef=useRef(initialCompleted);
 const inFlight=useRef(false),lastAttempt=useRef(0),mounted=useRef(false),leaving=useRef(false);
 const [state,setState]=useState({position:lastSaved.current,completed:initialCompleted,busy:false,error:''});
 const persist=useCallback(async function flush(force=false):Promise<void>{
  if(!enabled||inFlight.current)return;
  const requested=completion.current,seconds=position.current;
  if(requested===undefined&&seconds===lastSaved.current)return;
  if(requested===undefined&&!force&&Date.now()-lastAttempt.current<2000)return;
  lastAttempt.current=Date.now();inFlight.current=true;completion.current=undefined;
  if(mounted.current)setState(s=>({...s,busy:requested!==undefined||s.busy,error:''}));
  let succeeded=false;
  try{
   const response=await fetch('/api/mentory/lessons/'+encodeURIComponent(id)+'/progress',{
    method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,
    body:JSON.stringify({lastPositionSeconds:seconds,...(requested===undefined?{}:{completed:requested})})
   });
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||'Não foi possível salvar o progresso.');
   succeeded=true;lastSaved.current=seconds;completedRef.current=!!data.completedAt;
   if(mounted.current){
    setState({position:seconds,completed:completedRef.current,busy:completion.current!==undefined,error:''});
    if(requested!==undefined)router.refresh();
   }
  }catch(error){
   if(requested!==undefined&&completion.current===undefined)completion.current=requested;
   if(mounted.current)setState(s=>({...s,busy:false,error:error instanceof Error?error.message:'Não foi possível salvar o progresso.'}));
  }finally{
   inFlight.current=false;
   if(succeeded&&(completion.current!==undefined||leaving.current&&position.current!==lastSaved.current))void flush(true);
  }
 },[duration,enabled,id,router]);
 useEffect(()=>{
  mounted.current=true;leaving.current=false;
  if(!enabled)return()=>{mounted.current=false;};
  const interval=window.setInterval(()=>void persist(),STUDY_SAVE_INTERVAL_MS);
  const hidden=()=>{if(document.visibilityState==='hidden')void persist(true);};
  const pagehide=()=>{leaving.current=true;void persist(true);};
  const pageshow=()=>{leaving.current=false;};
  document.addEventListener('visibilitychange',hidden);
  window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);
  return()=>{
   mounted.current=false;leaving.current=true;window.clearInterval(interval);
   document.removeEventListener('visibilitychange',hidden);
   window.removeEventListener('pagehide',pagehide);window.removeEventListener('pageshow',pageshow);
   void persist(true);
  };
 },[enabled,persist]);
 function update(seconds:number){if(enabled)position.current=studyPosition(seconds,duration);}
 function toggle(){if(!enabled)return;completion.current=!completedRef.current;setState(s=>({...s,busy:true}));void persist(true);}
 return {state,update,persist,toggle};
}
