'use client';

import {useEffect,useMemo,useRef,useState,type DragEvent} from 'react';
import {useRouter} from 'next/navigation';
import {ArrowDownUp,ArrowLeft,ArrowRight,ArrowUpRight,CalendarDays,CheckCircle2,GripVertical,LayoutGrid,Search,UserRound,UsersRound,X} from 'lucide-react';
import {applicationLabels,applicationStatuses,isApplicationStatus,type ApplicationStatus} from '@/lib/mentory/application-status';
import {boardTransition,filterBoardCandidates,groupBoardCandidates,unknownBoardStatus,updateBoardCandidate,type BoardCandidate,type BoardStatus} from '@/lib/mentory/application-board';
import {applicationEnrollmentChecklist} from '@/lib/mentory/application-checklist';
import {moveCandidate} from './actions';
import styles from './kanban.module.css';

type StageFilter='ALL'|BoardStatus;
type Decision={card:BoardCandidate;target:ApplicationStatus};
const PAGE_SIZE=30;
const root='/mentory/admin/candidaturas';
const label=(status:BoardStatus)=>status===unknownBoardStatus?'Status não reconhecido':applicationLabels[status];
const dateFormatter=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Sao_Paulo'});
const formatDate=(iso:string)=>dateFormatter.format(new Date(iso));
function initials(name:string){
 const value=name.trim();if(value.includes('@'))return value.slice(0,2).toLocaleUpperCase('pt-BR');
 return value.split(/\s+/).filter(Boolean).slice(0,2).map(v=>v[0]).join('').toLocaleUpperCase('pt-BR')||'C';
}
const cardUrl=(id:string)=>root+'/'+encodeURIComponent(id);
const feedback:Record<string,string>={invalid:'Essa movimentação não é permitida para a etapa atual.',forbidden:'Sua sessão ou permissão administrativa não está disponível. Entre novamente.',conflict:'Esta candidatura foi alterada por outra sessão. O quadro foi atualizado; tente novamente.',error:'Não foi possível registrar a movimentação. Nenhum status foi alterado.'};

export default function CandidateBoard({initialCards,initialSearch,initialStatus}:{initialCards:BoardCandidate[];initialSearch:string;initialStatus:'ALL'|ApplicationStatus}){
 const router=useRouter();
 const [cards,setCards]=useState(initialCards);
 const [query,setQuery]=useState(initialSearch);
 const [stage,setStage]=useState<StageFilter>(initialStatus);
 const [counts,setCounts]=useState<Partial<Record<BoardStatus,number>>>({});
 const [dragId,setDragId]=useState<string|null>(null);
 const [hover,setHover]=useState<BoardStatus|null>(null);
 const [pending,setPending]=useState<string|null>(null);
 const [decision,setDecision]=useState<Decision|null>(null);
 const [checklist,setChecklist]=useState<Awaited<ReturnType<typeof applicationEnrollmentChecklist>>>(null);
 const [checklistLoading,setChecklistLoading]=useState(false);
 const [notice,setNotice]=useState<{kind:'success'|'error';text:string}|null>(null);
 const board=useRef<HTMLDivElement>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const dragRef=useRef<string|null>(null);
 const busy=useRef(false);

 useEffect(()=>setCards(initialCards),[initialCards]);
 useEffect(()=>setQuery(initialSearch),[initialSearch]);
 useEffect(()=>setStage(initialStatus),[initialStatus]);
 useEffect(()=>{
  const d=dialog.current;if(!d)return;
  if(decision&&!d.open)d.showModal();
  if(!decision&&d.open)d.close();
 },[decision]);

 useEffect(()=>{
  setChecklist(null);
  if(decision?.target!=='ENROLLED'){setChecklistLoading(false);return;}
  let active=true;setChecklistLoading(true);
  applicationEnrollmentChecklist(decision.card.id).then(result=>{if(active)setChecklist(result);}).catch(()=>{}).finally(()=>{if(active)setChecklistLoading(false);});
  return ()=>{active=false;};
 },[decision]);
 const groups=useMemo(()=>groupBoardCandidates(cards),[cards]);
 const filtered=useMemo(()=>groupBoardCandidates(filterBoardCandidates(cards,query)),[cards,query]);
 const columns=groups.filter(c=>stage==='ALL'||c.status===stage);
 const visibleTotal=filtered.filter(c=>stage==='ALL'||c.status===stage).reduce((sum,c)=>sum+c.cards.length,0);
 const enrolled=groups.find(c=>c.status==='ENROLLED')?.cards.length??0;
 const inPipeline=groups.filter(c=>['NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED'].includes(c.status)).reduce((sum,c)=>sum+c.cards.length,0);
 const dragged=dragId?cards.find(c=>c.id===dragId):undefined;
 const clearDrag=()=>{dragRef.current=null;setDragId(null);setHover(null);};
 const move=async(card:BoardCandidate,target:ApplicationStatus)=>{
  if(busy.current)return;
  if(boardTransition(card.status,target)!=='move')return;
  busy.current=true;setPending(card.id);setNotice(null);
  try{
   const result=await moveCandidate(card.id,card.revision,target);
   if(result.ok){
    setCards(previous=>updateBoardCandidate(previous,card.id,result));
    setNotice({kind:'success',text:card.name+' → '+applicationLabels[result.status]+'. Movimentação registrada.'});
    setCounts(previous=>({...previous,[result.status]:Math.max(previous[result.status]??PAGE_SIZE,PAGE_SIZE)}));
   }else{
    setNotice({kind:'error',text:feedback[result.code]??feedback.error});
    if(result.code==='conflict')router.refresh();
   }
  }catch{
   setNotice({kind:'error',text:'Não foi possível confirmar a movimentação. Atualize o quadro e confira o status antes de tentar novamente.'});
   router.refresh();
  }finally{busy.current=false;setPending(null);}
 };
 function requestMove(card:BoardCandidate,target:BoardStatus){
  clearDrag();
  if(busy.current||!isApplicationStatus(target)||target===card.status)return;
  const operation=boardTransition(card.status,target);
  if(operation==='blocked'){
   setNotice({kind:'error',text:feedback.invalid});
   return;
  }
  if(operation==='enrollment'||target==='REJECTED'||target==='WITHDRAWN'){
   setDecision({card,target});return;
  }
  void move(card,target);
 }
 function startDrag(event:DragEvent<HTMLSpanElement>,card:BoardCandidate){
  if(busy.current||!applicationStatuses.some(s=>boardTransition(card.status,s)!=='blocked')){event.preventDefault();return;}
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',card.id);
  const element=event.currentTarget.closest('[data-candidate-card]');
  if(element instanceof HTMLElement)event.dataTransfer.setDragImage(element,16,16);
  dragRef.current=card.id;setDragId(card.id);setHover(null);setNotice(null);
 }
 function dropOn(event:DragEvent<HTMLElement>,target:BoardStatus){
  event.preventDefault();
  const id=dragRef.current;
  if(!id){clearDrag();return;}
  const card=cards.find(c=>c.id===id);
  if(card)requestMove(card,target);else clearDrag();
 }
 function scrollBoard(direction:number){const el=board.current;if(el)el.scrollBy({left:direction*Math.max(260,el.clientWidth*.75),behavior:'smooth'});}
 function edgeScroll(event:DragEvent<HTMLDivElement>){
  const el=board.current;if(!el||!dragRef.current)return;
  const r=el.getBoundingClientRect();
  if(event.clientX<r.left+64)el.scrollLeft-=22;
  else if(event.clientX>r.right-64)el.scrollLeft+=22;
 }

 function renderCard(card:BoardCandidate){
  const options=applicationStatuses.filter(s=>boardTransition(card.status,s)!=='blocked');
  const movable=options.length>0;
  return <article key={card.id} data-candidate-card className={[styles.card,dragId===card.id?styles.dragging:'',pending===card.id?styles.pending:''].join(' ')} aria-busy={pending===card.id}>
   <div className={styles.cardTop}>
    <span className={styles.avatar} aria-hidden="true">{initials(card.name)}</span>
    <div className={styles.identity}><a href={cardUrl(card.id)} className={styles.candidateName}>{card.name}</a>{card.name!==card.email&&<span title={card.email}>{card.email}</span>}</div>
    {movable&&<span className={styles.handle} draggable={!pending} onDragStart={e=>startDrag(e,card)} onDragEnd={clearDrag} title="Arrastar para outra etapa" aria-hidden="true"><GripVertical size={19}/></span>}
   </div>
   <div className={styles.cardMeta}><span><CalendarDays size={14} aria-hidden="true"/>{formatDate(card.createdAt)}</span>{card.hasAccount?<span className={styles.linked}><CheckCircle2 size={14} aria-hidden="true"/> Conta vinculada</span>:<span><UserRound size={14} aria-hidden="true"/> {card.matchingAccount?"Conta encontrada · não vinculada":"Sem conta vinculada"}</span>}</div>
   <div className={styles.cardBottom}>
    <a href={cardUrl(card.id)} className={styles.detailsLink}>Ver candidatura <ArrowUpRight size={14} aria-hidden="true"/></a>
    {movable&&<label className={styles.moveControl}><ArrowDownUp size={14} aria-hidden="true"/><select aria-label={'Mover candidatura de '+card.name} value="" disabled={!!pending} onChange={e=>{if(isApplicationStatus(e.target.value))requestMove(card,e.target.value);}}><option value="" disabled>{pending===card.id?'Salvando…':'Mover'}</option>{options.map(s=><option key={s} value={s}>{applicationLabels[s]}</option>)}</select></label>}
   </div>
  </article>;
 }

 return <div className={styles.page}>
  <header className={styles.heading}><div><span className={styles.eyebrow}>GESTÃO COMERCIAL</span><h1>Candidaturas</h1><p>Acompanhe e movimente os candidatos em cada etapa da seleção.</p></div><button type="button" className={styles.refresh} disabled={!!pending} onClick={()=>{setNotice(null);router.refresh();}}>Atualizar quadro</button></header>
  <div className={styles.metrics}>
   <div className={styles.metric}><span className={styles.metricIcon}><UsersRound size={21} aria-hidden="true"/></span><div><span>Total de candidaturas</span><strong>{cards.length}</strong></div></div>
   <div className={styles.metric}><span className={styles.metricIcon}><LayoutGrid size={21} aria-hidden="true"/></span><div><span>Em andamento</span><strong>{inPipeline}</strong></div></div>
   <div className={styles.metric}><span className={styles.metricIcon+' '+styles.metricGreen}><CheckCircle2 size={21} aria-hidden="true"/></span><div><span>Matriculados</span><strong>{enrolled}</strong></div></div>
   <div className={styles.metric}><span className={styles.metricIcon+' '+styles.metricGreen}><ArrowUpRight size={21} aria-hidden="true"/></span><div><span>Conversão acumulada</span><strong>{cards.length?Math.round(enrolled/cards.length*100):0}%</strong></div></div>
  </div>
  <section className={styles.toolbar} aria-label="Filtros de candidaturas">
   <label className={styles.search}><Search size={20} aria-hidden="true"/><input type="search" aria-label="Buscar por nome ou e-mail" placeholder="Buscar por nome ou e-mail" value={query} maxLength={254} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" onClick={()=>setQuery('')} aria-label="Limpar busca"><X size={18}/></button>}</label>
   <label className={styles.stage}><span>Etapa</span><select value={stage} onChange={e=>{const value=e.target.value;if(value==='ALL'||value===unknownBoardStatus||isApplicationStatus(value)){setStage(value);board.current?.scrollTo({left:0});}}} aria-label="Filtrar por etapa"><option value="ALL">Todas as etapas</option>{groups.map(c=><option key={c.status} value={c.status}>{label(c.status)} ({c.cards.length})</option>)}</select></label>
   <div className={styles.viewCount} aria-live="polite">{visibleTotal} {visibleTotal===1?'candidato':'candidatos'}</div>
   <div className={styles.arrows}><button type="button" onClick={()=>scrollBoard(-1)} disabled={stage!=='ALL'} aria-label="Etapas anteriores"><ArrowLeft size={19}/></button><button type="button" onClick={()=>scrollBoard(1)} disabled={stage!=='ALL'} aria-label="Próximas etapas"><ArrowRight size={19}/></button></div>
  </section>
  {notice&&<div className={notice.kind==='success'?styles.success:styles.error} role={notice.kind==='success'?'status':'alert'}><span>{notice.text}</span><button type="button" aria-label="Fechar mensagem" onClick={()=>setNotice(null)}><X size={18}/></button></div>}
  <div className={styles.boardHint}><span><GripVertical size={16} aria-hidden="true"/> Arraste pelo ícone ou use Mover no card.</span><span>Deslize para ver todas as etapas.</span></div>
  <div ref={board} className={styles.board} onDragOver={edgeScroll} role="region" aria-label="Quadro Kanban de candidaturas" tabIndex={0}>
   {columns.map(column=>{
    const matching=filtered.find(c=>c.status===column.status)?.cards??[];
    const limit=counts[column.status]??PAGE_SIZE;
    const isHovered=hover===column.status;
    const target=dragged?boardTransition(dragged.status,column.status):'blocked';
    const canDrop=!!dragged&&target!=='blocked';
    return <section key={column.status} data-stage={column.status} className={[styles.column,canDrop?styles.dropReady:'',isHovered?(canDrop?styles.dropActive:styles.dropBlocked):''].join(' ')}
      aria-label={label(column.status)+' · '+matching.length+' candidaturas'}
      onDragOver={e=>{if(!dragRef.current)return;e.preventDefault();e.dataTransfer.dropEffect=canDrop?'move':'none';setHover(column.status);}}
      onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setHover(v=>v===column.status?null:v);}}
      onDrop={e=>dropOn(e,column.status)}>
     <header className={styles.columnHead}><div><span className={styles.stageDot}/><h2>{label(column.status)}</h2></div><span className={styles.count} title={column.cards.length+' candidaturas no total'}>{query.trim()?matching.length+' / '+column.cards.length:column.cards.length}</span></header>
     <div className={styles.columnBody}>
      {matching.length===0?<div className={styles.empty}>{query.trim()?'Nenhum resultado nesta etapa.':'Nenhuma candidatura nesta etapa.'}</div>:matching.slice(0,limit).map(renderCard)}
      {matching.length>limit&&<button type="button" className={styles.loadMore} onClick={()=>setCounts(previous=>({...previous,[column.status]:limit+PAGE_SIZE}))}>Carregar mais ({matching.length-limit})</button>}
      {dragged&&canDrop&&<div className={styles.dropHint}>{target==='enrollment'?'Conferir matrícula':'Solte para mover'}</div>}
     </div>
    </section>;
   })}
  </div>
  <dialog ref={dialog} className={styles.dialog} onClose={()=>setDecision(null)} onCancel={()=>setDecision(null)} aria-labelledby="kanban-dialog-title">
   {decision&&<div className={styles.dialogInner}>
    <button type="button" className={styles.close} aria-label="Fechar" onClick={()=>setDecision(null)}><X size={22}/></button>
    <h2 id="kanban-dialog-title">{decision.target==='ENROLLED'?'Conferir matrícula':'Confirmar movimentação'}</h2>
    <p><strong>{decision.card.name}</strong> · {applicationLabels[decision.target]}</p>
    {decision.target==='ENROLLED'?<><p>A matrícula exige conta verificada e contratação ativa da Mentoria. Acesso experimental ou cortesia não habilita esta etapa.</p>{checklistLoading?<p role="status">Consultando requisitos…</p>:checklist?<div style={{display:"grid",gap:10,maxHeight:"45vh",overflowY:"auto"}}>{checklist.rows.map(r=><div key={r.label}><strong style={{color:r.done?"#99f1cf":"#f4d595"}}>{r.done?"✓":"○"} {r.label}</strong><p>{r.detail}</p>{!r.done&&<a href={r.href}>{r.action}</a>}</div>)}</div>:<p>Não foi possível consultar os requisitos. Abra a ficha para conferi-los.</p>}<a className="btn btn-primary" href={cardUrl(decision.card.id)+'#matricula'}>{checklist?.ready?"Confirmar matrícula na ficha":"Abrir ficha da candidatura"} <ArrowUpRight size={16}/></a></>:<><p>Essa etapa é final e não pode ser revertida pelo quadro. Confirme somente se a decisão já foi registrada pela equipe.</p><div className={styles.actions}><button type="button" className="btn btn-outline" onClick={()=>setDecision(null)}>Cancelar</button><button type="button" className="btn btn-primary" onClick={()=>{const current=decision;setDecision(null);void move(current.card,current.target);}}>Confirmar mudança</button></div></>}
   </div>}
  </dialog>
 </div>;
}

