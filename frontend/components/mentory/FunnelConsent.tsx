'use client';
import {useEffect,useState} from 'react';
import type {NavigationStep} from '@/lib/mentory/funnel-session';
const key='mentory-funnel-consent',sessionKey='mentory-funnel-session';
export function consentedSession(){try{return sessionStorage.getItem(key)==='yes'?sessionStorage.getItem(sessionKey):null;}catch{return null;}}
export function trackNavigation(step:NavigationStep){
 try{if(sessionStorage.getItem(key)!=='yes')return;let sessionId=sessionStorage.getItem(sessionKey);if(!sessionId){sessionId=crypto.randomUUID();sessionStorage.setItem(sessionKey,sessionId);}
 void fetch('/api/mentory/funnel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:true,sessionId,step}),keepalive:true}).catch(()=>{});
 }catch{}
}
export default function FunnelConsent({step}:{step:'landing_view'|'launch_view'|'premium_view'|'application_start'}){
 const [choice,setChoice]=useState<string|null>(null);
 useEffect(()=>{try{const saved=sessionStorage.getItem(key);setChoice(saved??'unset');if(saved==='yes')trackNavigation(step);}catch{setChoice('no');}},[step]);
 useEffect(()=>{if(step!=='landing_view'&&step!=='launch_view'&&step!=='premium_view')return;const click=(e:MouseEvent)=>{if(e.target instanceof Element&&e.target.closest('a[href="/aplicacao"]'))trackNavigation(step==='premium_view'?'premium_click':step==='launch_view'?'launch_click':'application_click');};document.addEventListener('click',click);return()=>document.removeEventListener('click',click);},[step]);
 function choose(value:string){try{sessionStorage.setItem(key,value);if(value==='yes')trackNavigation(step);else sessionStorage.removeItem(sessionKey);}catch{}setChoice(value);}
 if(choice===null)return null;
 const control={display:'inline-flex',alignItems:'center',justifyContent:'center',minHeight:44,padding:'8px 14px',border:'1px solid #587A9E',borderRadius:8,background:'transparent',color:'#E4EDF7',fontSize:14,fontWeight:600,cursor:'pointer',lineHeight:1.4} as const;
 return <aside aria-label="Preferências de métricas" style={{padding:choice==='unset'?'20px 16px':'8px 16px',background:'#0A1B33',color:'#B9CBDF',fontSize:14,lineHeight:1.5,textAlign:'center'}}>{choice==='unset'?<div style={{maxWidth:680,margin:'0 auto',display:'grid',gap:10}}><p style={{margin:0,fontSize:14}}>Permite métricas opcionais de navegação nesta sessão? <a style={{color:'#B9CBDF',textDecoration:'underline'}} href="/mentory/privacidade">Saiba mais sobre privacidade.</a></p><div style={{display:'flex',flexWrap:'wrap',justifyContent:'center',gap:10}}><button style={control} type="button" onClick={()=>choose('yes')}>Permitir</button><button style={control} type="button" onClick={()=>choose('no')}>Recusar</button></div></div>:<button style={{...control,border:0,fontWeight:400,textDecoration:'underline'}} type="button" onClick={()=>setChoice('unset')}>Preferências de privacidade</button>}</aside>;
}
