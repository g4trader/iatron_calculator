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
export default function FunnelConsent({step}:{step:'landing_view'|'application_start'}){
 const [choice,setChoice]=useState<string|null>(null);
 useEffect(()=>{try{const saved=sessionStorage.getItem(key);setChoice(saved??'unset');if(saved==='yes')trackNavigation(step);}catch{setChoice('no');}},[step]);
 useEffect(()=>{if(step!=='landing_view')return;const click=(e:MouseEvent)=>{if(e.target instanceof Element&&e.target.closest('a[href="/aplicacao"]'))trackNavigation('application_click');};document.addEventListener('click',click);return()=>document.removeEventListener('click',click);},[step]);
 function choose(value:string){try{sessionStorage.setItem(key,value);if(value==='yes')trackNavigation(step);else sessionStorage.removeItem(sessionKey);}catch{}setChoice(value);}
 if(choice===null)return null;
 return <aside aria-label="Preferências de métricas" style={{padding:'12px 16px',background:'#fff',color:'#172b39',fontSize:14}}>{choice==='unset'?<><p>Você permite métricas opcionais de navegação nesta sessão? Não coletamos suas respostas ou dados de contato para essas métricas.</p><button type="button" onClick={()=>choose('yes')}>Permitir métricas</button>{' '}<button type="button" onClick={()=>choose('no')}>Recusar</button>{' '}<a href="/mentory/privacidade">Privacidade</a></>:<button type="button" onClick={()=>choose(choice==='yes'?'no':'yes')}>{choice==='yes'?'Desativar métricas opcionais':'Ativar métricas opcionais'}</button>}</aside>;
}
