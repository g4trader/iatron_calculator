'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, ArrowLeft, ArrowUp, ArrowDown, BookOpen, MoreHorizontal, FileText } from 'lucide-react';
import CourseCover from './CourseCover';
import EditorDialog from './EditorDialog';
import dynamic from 'next/dynamic';
const LessonEditor = dynamic(() => import('./LessonEditor'), { loading: () => <p role="status">Carregando editor de aula…</p> });
import { editorialRequest, Module, useUnsavedChanges } from './editor-utils';

function ModuleForm({ module, save, close, coverChanged }: { module?: Module; save: (body: Record<string, unknown>) => Promise<void>; close: () => void; coverChanged: () => void }) {
  const [title, setTitle] = useState(module?.title || ''); const [description, setDescription] = useState(module?.description || ''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [coverVersion,setCoverVersion]=useState(0);
  async function updateCover(file?:File){
    if(!module||busy)return;
    setBusy(true);setError('');
    try{
      let blob:Blob|undefined;
      if(file){
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5000000)throw Error('Selecione JPG, PNG ou WEBP de até 5 MB.');
        const image=await createImageBitmap(file);
        try{
          const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
          const ctx=canvas.getContext('2d');if(!ctx)throw Error('Não foi possível preparar a imagem.');
          const scale=Math.min(image.width/1280,image.height/720);
          const w=1280*scale,h=720*scale;
          ctx.drawImage(image,(image.width-w)/2,(image.height-h)/2,w,h,0,0,1280,720);
          blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Imagem inválida.')),'image/jpeg',.85));
        }finally{image.close();}
        if(blob.size>1000000)throw Error('Imagem otimizada excede 1 MB.');
      }
      const response=await fetch('/api/mentory/modules/'+encodeURIComponent(module.id)+'/cover'+(file?'':'?restore=1'),{method:'POST',headers:blob?{'Content-Type':'image/jpeg'}:{},body:blob});
      const result=await response.json();if(!response.ok)throw Error(result.error||'Falha ao salvar capa.');
      setCoverVersion(Date.now());coverChanged();
    }catch(e){setError(e instanceof Error?e.message:'Falha ao salvar capa.');}finally{setBusy(false);}
  }
  const dirty = title !== (module?.title || '') || description !== (module?.description || ''); useUnsavedChanges(dirty);
  const cancel = () => { if (!busy && (!dirty || confirm('Descartar as alterações deste módulo?'))) close(); };
  return <EditorDialog title={module ? 'Editar módulo' : 'Novo módulo'} close={cancel}><form className="editor-form" onSubmit={async e => { e.preventDefault(); if (!title.trim()) { setError('Informe o título do módulo.'); return; } setBusy(true); setError(''); try { await save({ action: 'module.save', id: module?.id, expectedUpdatedAt: module?.updatedAt, title, description }); } catch(e) { setError((e as Error).message); } finally { setBusy(false); } }}><label>Título do módulo<input disabled={busy} autoFocus value={title} onChange={e => setTitle(e.target.value)} required maxLength={200}/></label><label>Descrição<textarea disabled={busy} value={description} onChange={e => setDescription(e.target.value)} maxLength={5000} rows={4}/></label>{module?<section><h3>Capa do módulo</h3><CourseCover moduleId={module.id} version={coverVersion}/><label>Personalizar imagem<input disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void updateCover(file);}}/></label><p className="notice">JPG, PNG ou WEBP até 5 MB. Recorte central 16:9. A capa é salva separadamente, sem alterar a publicação.</p><button type="button" className="btn btn-outline" disabled={busy} onClick={()=>{if(confirm('Restaurar a capa padrão?'))void updateCover();}}>Restaurar capa padrão</button></section>:<p className="notice">Salve o módulo antes de personalizar sua capa.</p>}{error && <p role="alert" className="field-error">{error}</p>}<footer className="editor-actions"><button type="button" className="btn btn-outline" onClick={cancel} disabled={busy}>Cancelar</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : (module?'Salvar alterações':'Salvar módulo em rascunho')}</button></footer></form></EditorDialog>;
}
type CreateKind = 'lesson' | 'material';

function ContentCreationDialog({kind,modules,close,choose,createModule,createLesson}:{
  kind:CreateKind; modules:Module[]; close:()=>void;
  choose:(moduleId:string, lessonId?:string)=>void; createModule:()=>void; createLesson:(moduleId:string)=>void;
}) {
  const first=(kind==='material'?modules.find(m=>m.lessons.length>0):undefined)||modules[0];
  const [moduleId,setModuleId]=useState(first?.id||'');
  const [lessonId,setLessonId]=useState(first?.lessons[0]?.id||'');
  const selected=modules.find(m=>m.id===moduleId);
  const selectedLesson=selected?.lessons.find(l=>l.id===lessonId);
  return <EditorDialog title={kind==='lesson'?'Nova aula':'Novo material'} close={close}>
    <form className="editor-form" onSubmit={e=>{e.preventDefault();if(selected&&(kind==='lesson'||selectedLesson))choose(selected.id,kind==='material'?selectedLesson?.id:undefined);}}>
      {!modules.length?<><p className="notice">Crie um módulo antes de cadastrar aulas ou materiais.</p><footer className="editor-actions"><button type="button" className="btn btn-outline" onClick={close}>Cancelar</button><button type="button" className="btn btn-primary" onClick={createModule}><Plus size={16}/>Criar módulo</button></footer></>:<>
        <p className="notice">{kind==='lesson'?'Selecione o módulo ao qual a nova aula pertence.':'Selecione o módulo e a aula que receberá o material.'}</p>
        <label>Módulo<select required value={moduleId} onChange={e=>{const id=e.target.value;setModuleId(id);setLessonId(modules.find(m=>m.id===id)?.lessons[0]?.id||'');}}>{modules.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
        {kind==='material'&&(selected?.lessons.length?<label>Aula<select required value={lessonId} onChange={e=>setLessonId(e.target.value)}>{selected.lessons.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label>:<p className="notice">Este módulo ainda não possui aulas. Crie uma aula antes de adicionar materiais.</p>)}
        <footer className="editor-actions"><button type="button" className="btn btn-outline" onClick={close}>Cancelar</button>{kind==='material'&&!selectedLesson?<button className="btn btn-primary" type="button" disabled={!selected} onClick={()=>selected&&createLesson(selected.id)}><Plus size={16}/>Criar aula</button>:<button className="btn btn-primary" disabled={!selected}>Continuar</button>}</footer>
      </>}
    </form>
  </EditorDialog>;
}

export default function ContentManager({ initial, admin }: { initial: Module[]; admin: boolean }) {
  const params = useSearchParams(); const router = useRouter();
  const [coverVersion,setCoverVersion]=useState(0);
  const [modules, setModules] = useState(initial); const [selected, setSelected] = useState(params.get('module') || '');
  const [editingLesson, setEditingLesson] = useState<string | null>(params.get('lesson') || (params.get('new') === 'lesson' && params.get('module') ? 'new' : null));
  const [moduleForm, setModuleForm] = useState<Module | 'new' | null>(params.get('new') === 'module' ? 'new' : null);
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState('all'); const [sort, setSort] = useState('position'); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  const [libraryView, setLibraryView] = useState(['aulas','materiais'].includes(params.get('view')||'')?params.get('view')!:'modulos');
  const [moduleFilter,setModuleFilter]=useState(''); const [libraryPage,setLibraryPage]=useState(1);
  const [lessonStep, setLessonStep] = useState(0);
  const [initialMaterial,setInitialMaterial]=useState(false);
  const [returnToLibrary,setReturnToLibrary]=useState(false);
  const [creation,setCreation]=useState<CreateKind|null>(params.get('new')==='lesson'&&!params.get('module')?'lesson':null);
  const queryString = params.toString();
  useEffect(() => {
    const q=new URLSearchParams(queryString);
    const view=q.get('view');setModuleFilter('');setLibraryPage(1); setLibraryView(view==='aulas'||view==='materiais'?view:'modulos');
    const module=q.get('module')||'';setSelected(module);setLessonStep(0);setInitialMaterial(false);setReturnToLibrary(false);
    setEditingLesson(q.get('lesson')||(q.get('new')==='lesson'&&module?'new':null));
    setCreation(q.get('new')==='lesson'&&!module?'lesson':null);
    if(q.get('new')==='module')setModuleForm('new');
  }, [queryString]);
  function openLesson(moduleId:string,id:string,step=0,material=false,fromLibrary=false){
    setCreation(null);setSelected(moduleId);setLessonStep(step);setInitialMaterial(material);setReturnToLibrary(fromLibrary);setEditingLesson(id);
  }
  function changeLibrary(view:string){
    setLibraryView(view);setQuery('');setFilter('all');setModuleFilter('');setLibraryPage(1);
    router.replace('/mentory/admin/conteudo'+(view==='modulos'?'':'?view='+view),{scroll:false});
  }
  function addContent(){
    if(libraryView==='modulos')setModuleForm('new');
    else setCreation(libraryView==='materiais'?'material':'lesson');
  }
  const current = modules.find(m => m.id === selected);
  async function refresh() { const response = await fetch('/api/mentory/admin/content'); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Não foi possível atualizar o conteúdo.'); setModules(data.modules); return data.modules as Module[]; }
  async function mutate(body: Record<string, unknown>) { const result = await editorialRequest(body); const rows = await refresh(); return { id: result.id, modules: rows }; }
  async function action(body: Record<string, unknown>, text: string) { setBusy(true); setError(''); try { await mutate(body); setMessage(text); } catch(e) { setError((e as Error).message); } finally { setBusy(false); } }
  function reorder(kind: 'module' | 'lesson', rows: { id: string }[], index: number, delta: number) { const ids = rows.map(r => r.id); [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]]; void action({ action: 'reorder', kind, parentId: kind === 'lesson' ? selected : undefined, ids }, 'Ordem salva.'); }
  const order = (kind: 'module' | 'lesson', rows: { id: string }[], i: number, title: string) => <div className="order-controls"><button className="icon-button" aria-label={`Mover ${title} para cima`} disabled={busy || i === 0} onClick={() => reorder(kind, rows, i, -1)}><ArrowUp size={16}/></button><button className="icon-button" aria-label={`Mover ${title} para baixo`} disabled={busy || i === rows.length - 1} onClick={() => reorder(kind, rows, i, 1)}><ArrowDown size={16}/></button></div>;
  if (current && editingLesson) return <LessonEditor initialStep={lessonStep} initialMaterialForm={initialMaterial} key={editingLesson} modules={modules} moduleId={current.id} initial={current.lessons.find(l => l.id === editingLesson)} admin={admin} mutate={mutate} refresh={refresh} close={() => { setEditingLesson(null); setInitialMaterial(false); if(returnToLibrary)setSelected(''); setMessage(''); }}/>
  const rows = modules.filter(m => (filter === 'all' || m.status === filter) && `${m.title} ${m.description}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))); if (sort === 'title') rows.sort((a,b) => a.title.localeCompare(b.title, 'pt-BR'));
  const allLessons = modules.filter(m=>!moduleFilter||m.id===moduleFilter).flatMap(m=>m.lessons.filter(l=>libraryView!=='materiais'||l.materials.length).map(l=>({m,l})));
  const libraryEntries = allLessons.filter(({m,l})=>(filter==='all'||l.status===filter)&&`${l.title} ${m.title} ${libraryView==='materiais'?l.materials.map(mat=>mat.title).join(' '):''}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));
  if(sort==='title') libraryEntries.sort((a,b)=>a.l.title.localeCompare(b.l.title,'pt-BR'));
  const pageSize=20;const totalPages=Math.max(1,Math.ceil(libraryEntries.length/pageSize));const page=Math.min(libraryPage,totalPages);
  const counts = libraryView==='modulos' ? modules : allLessons.map(({l})=>l);
  return <div className="content-manager"><div role="status">{message && <p className="message">{message}</p>}</div>{error && <p role="alert" className="field-error">{error}</p>}
    {current ? <><button className="back-link" onClick={() => setSelected('')}><ArrowLeft size={16}/>Todos os módulos</button><div className="module-detail-heading"><CourseCover moduleId={current.id} version={coverVersion} index={modules.indexOf(current)}/><div><span className={`content-status ${current.status.toLowerCase()}`}>{current.status === 'PUBLISHED' ? 'Publicado' : 'Rascunho'}</span><h2>{current.title}</h2><p>{current.description || 'Adicione uma descrição para orientar seus alunos.'}</p><p>{current.lessons.length} aulas · {current.lessons.reduce((n,l) => n + l.materials.length, 0)} materiais</p><button className="btn btn-outline" onClick={() => setModuleForm(current)}>Editar módulo</button></div></div>
      <div className="section-row"><h2>Aulas do módulo</h2><button className="btn btn-primary" onClick={() => openLesson(current.id,'new')}><Plus size={18}/>Nova aula</button></div><p className="notice">Use as setas para salvar a ordem das aulas, inclusive pelo teclado.</p>
      {!current.lessons.length && <div className="empty-state"><BookOpen size={32}/><h3>Este módulo está pronto para a primeira aula.</h3><button className="btn btn-primary" onClick={() => openLesson(current.id,'new')}>Criar primeira aula</button></div>}
      <div className="editor-lesson-list">{current.lessons.map((l,i) => <article key={l.id} className="editor-lesson-row"><span className="lesson-number">{i + 1}</span><button className="content-title" onClick={() => openLesson(current.id,l.id)}><strong>{l.title}</strong><span>{Math.ceil(l.duration / 60)} min · {l.materials.length} materiais</span></button><span className={`content-status ${l.status.toLowerCase()}`}>{l.status === 'PUBLISHED' ? 'Publicada' : 'Rascunho'}</span>{order('lesson', current.lessons, i, l.title)}<button className="btn btn-outline" onClick={() => openLesson(current.id,l.id)}>Editar aula</button><button className="text-danger" disabled={busy} onClick={() => { if (confirm(`Excluir “${l.title}”? Os materiais e o progresso vinculados serão removidos. Esta ação não pode ser desfeita.`)) void action({ action: 'delete', kind: 'lesson', id: l.id }, 'Aula excluída.'); }}>Excluir</button></article>)}</div>
      {admin && <section className="publication-panel"><h3>Liberação manual do módulo</h3><p>{current.status === 'PUBLISHED' ? 'Liberado: alunos com matrícula ativa podem acessar as aulas publicadas.' : 'Bloqueado: o aluno vê o módulo com cadeado, mas não acessa suas aulas. Publique e revise as aulas antes de liberar.'}</p><button className="btn btn-primary" disabled={busy || current.status !== 'PUBLISHED' && (!current.lessons.length || !current.lessons.some(l => l.status === 'PUBLISHED' && l.duration>0 && !!l.videoAssetId))} onClick={() => void action({ action: 'publication', kind: 'module', id: current.id, publish: current.status !== 'PUBLISHED' }, 'Status do módulo atualizado.')}>{current.status === 'PUBLISHED' ? 'Bloquear módulo' : 'Liberar módulo'}</button></section>}
    </> : <><nav className="content-tabs" aria-label="Biblioteca editorial">{[['modulos','Módulos'],['aulas','Aulas'],['materiais','Materiais']].map(([value,label])=><button key={value} aria-pressed={libraryView===value} type="button" onClick={()=>changeLibrary(value)}>{label}</button>)}</nav><div className="section-row"><div><h2>{libraryView==='aulas'?'Aulas':libraryView==='materiais'?'Materiais':'Módulos'}</h2><p>Organize o conteúdo e acompanhe a publicação.</p></div><button type="button" className="btn btn-primary" onClick={addContent}><Plus size={18}/>{libraryView==='aulas'?'Nova aula':libraryView==='materiais'?'Novo material':'Novo módulo'}</button></div><div className="library-tools"><label>{libraryView==='modulos'?'Buscar módulos':'Buscar conteúdo'}<input type="search" value={query} onChange={e => {setQuery(e.target.value);setLibraryPage(1);}} placeholder="Título ou descrição"/></label>{libraryView!=='modulos'&&<label>Módulo<select value={moduleFilter} onChange={e=>{setModuleFilter(e.target.value);setLibraryPage(1);}}><option value="">Todos os módulos</option>{modules.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>}<label>Status<select value={filter} onChange={e => {setFilter(e.target.value);setLibraryPage(1);}}><option value="all">Todos ({counts.length})</option><option value="DRAFT">Rascunhos ({counts.filter(m => m.status === 'DRAFT').length})</option><option value="PUBLISHED">Publicados ({counts.filter(m => m.status === 'PUBLISHED').length})</option></select></label><label>Ordenar por<select value={sort} onChange={e => {setSort(e.target.value);setLibraryPage(1);}}><option value="position">Ordem do curso</option><option value="title">Título</option></select></label></div>
      {libraryView !== 'modulos' ? <div className="editor-lesson-list">{libraryEntries.slice((page-1)*pageSize,page*pageSize).map(({m,l})=><article className="editor-lesson-row" key={l.id}><FileText size={24}/><div className="content-title"><strong>{l.title}</strong><span>{m.title} · {l.materials.length} materiais</span>{libraryView==='materiais'&&<span>{l.materials.map(mat=>mat.title).join(' · ')}</span>}</div><span className={`content-status ${l.status.toLowerCase()}`}>{l.status==='PUBLISHED'?'Publicada':'Rascunho'}</span><button className="btn btn-outline" onClick={()=>openLesson(m.id,l.id,libraryView==='materiais'?2:0,false,true)}>Abrir {libraryView==='materiais'?'materiais':'aula'}</button></article>)}{!libraryEntries.length&&<section className="empty-state"><h3>Nenhum conteúdo encontrado.</h3><p>Ajuste os filtros ou adicione conteúdo ao módulo.</p></section>}{libraryEntries.length>0&&<div className="row-actions content-pagination"><span role="status">{(page-1)*pageSize+1}–{Math.min(page*pageSize,libraryEntries.length)} de {libraryEntries.length} resultados</span><button type="button" className="btn btn-outline" disabled={page===1} onClick={()=>setLibraryPage(page-1)}>Anterior</button><button type="button" className="btn btn-outline" disabled={page===totalPages} onClick={()=>setLibraryPage(page+1)}>Próxima</button></div>}</div> : <>      {!rows.length && <section className="empty-state"><BookOpen size={32}/><h3>{modules.length ? 'Nenhum módulo corresponde à busca.' : 'Comece pelo primeiro módulo.'}</h3><p>{modules.length ? 'Ajuste o título ou o filtro de status.' : 'Crie um rascunho e adicione as aulas quando estiver pronto.'}</p></section>}
      <div className="module-library">{rows.map(m => <article className="library-module" key={m.id}><CourseCover compact moduleId={m.id} version={coverVersion} index={modules.indexOf(m)}/><button className="content-title" onClick={() => setSelected(m.id)}><strong>{m.title}</strong><span>{m.description || 'Sem descrição'}</span></button><span className="module-count">{m.lessons.length} aulas</span><span className={`content-status ${m.status.toLowerCase()}`}>{m.status === 'PUBLISHED' ? 'Publicado' : 'Rascunho'}</span>{sort === 'position' && !query && filter === 'all' && order('module', modules, modules.indexOf(m), m.title)}<details className="context-menu"><summary aria-label={`Ações de ${m.title}`}><MoreHorizontal size={20}/></summary><div><button onClick={() => setSelected(m.id)}><BookOpen size={16}/>Abrir módulo</button><button onClick={() => setModuleForm(m)}>Editar informações</button><button onClick={() => openLesson(m.id,'new',0,false,true)}><FileText size={16}/>Nova aula</button><button className="text-danger" disabled={busy} onClick={() => { if (confirm(`Excluir “${m.title}” e suas ${m.lessons.length} aulas? Materiais e progressos vinculados também serão removidos.`)) void action({ action: 'delete', kind: 'module', id: m.id }, 'Módulo excluído.'); }}>Excluir módulo</button></div></details></article>)}</div>
</>}
    </>}{creation&&<ContentCreationDialog key={creation} kind={creation} modules={modules} close={()=>setCreation(null)} choose={(moduleId,lessonId)=>openLesson(moduleId,lessonId||'new',lessonId?2:0,!!lessonId,true)} createModule={()=>{setCreation(null);setLibraryView('modulos');setModuleForm('new');}} createLesson={moduleId=>openLesson(moduleId,'new',0,false,true)}/>} {moduleForm && <ModuleForm coverChanged={()=>setCoverVersion(Date.now())} key={moduleForm === 'new' ? 'new' : moduleForm.id} module={moduleForm === 'new' ? undefined : moduleForm} close={() => setModuleForm(null)} save={async body => { const result = await mutate(body); setModuleForm(null); setSelected(result.id); setMessage(moduleForm==='new'?'Módulo salvo em rascunho.':'Alterações do módulo salvas.'); }}/>}</div>;
}

