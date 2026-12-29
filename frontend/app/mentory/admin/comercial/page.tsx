import {redirect} from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {createCommercialPrice,createCommercialProduct,createCommercialOffer,createCommercialCondition,activateCommercialCondition,deactivateCommercialCondition,deactivateCommercialOffer} from '@/lib/mentory/commercial-admin';
import {createCommercialComposition,type CompositionTerm} from '@/lib/mentory/commercial-composition-admin';
import {commercialServices} from '@/lib/mentory/commercial-service-composition';
import {parseCommercialMoney,commercialDateEnd,isCurrentWindow,usableCondition,isV1PaymentMethod,paymentLabels,serviceLabels,campaignLabel} from '@/lib/mentory/commercial-v1-policy';
import {prisma} from '@/lib/prisma';
import type {ReactNode} from 'react';
import styles from './commercial.module.css';
export const dynamic='force-dynamic';
const root='/mentory/admin/comercial';
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const date=(d:Date|null)=>d?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo'}).format(d):'Sem data';
const field=(f:FormData,k:string)=>String(f.get(k)??'').trim();
function terms(f:FormData):CompositionTerm[]{
 return commercialServices.flatMap(serviceCode=>{
  const durationMode=field(f,serviceCode);
  return durationMode==='EXCLUDED'?[]:[{serviceCode,durationMode,durationMonths:durationMode==='FIXED_MONTHS'?Number(f.get(serviceCode+'_months')):null}];
 });
}
function finish(view:string,ok:boolean,operation:string,code=''):never{
 redirect(root+'?'+new URLSearchParams({view,saved:ok?'yes':'no',operation,...(code?{product:code}:{})}));
}
// Module-level server actions deliberately capture no page-local functions/data.
async function saveProduct(f:FormData){'use server';
 const code=field(f,'code').toUpperCase(), amount=parseCommercialMoney(field(f,'amount'));
 const ok=f.get('confirmed')==='on'&&amount!==null&&await createCommercialProduct(code,field(f,'name'),Number(f.get('months')),amount,terms(f));
 finish('catalog',ok,'product',ok?code:'');
}
async function saveComposition(f:FormData){'use server';
 const code=field(f,'productCode');
 const ok=f.get('confirmed')==='on'&&await createCommercialComposition(code,Number(f.get('version')),terms(f));
 finish('catalog',ok,'composition',code);
}
async function savePrice(f:FormData){'use server';
 const code=field(f,'productCode'), amount=parseCommercialMoney(field(f,'amount'));
 const ok=f.get('confirmed')==='on'&&amount!==null&&await createCommercialPrice(code,amount);
 finish('catalog',ok,'price',code);
}
async function saveOffer(f:FormData){'use server';
 const code=field(f,'productCode'), amount=parseCommercialMoney(field(f,'amount')), raw=field(f,'endsAt'), end=raw?commercialDateEnd(raw):null;
 const ok=f.get('confirmed')==='on'&&amount!==null&&(!raw||end!==null)&&await createCommercialOffer(code,field(f,'code').toUpperCase(),amount,end);
 finish('offers',ok,'offer',code);
}
async function saveCondition(f:FormData){'use server';
 const code=field(f,'productCode'), raw=field(f,'offer'), [offerCode,offerVersion]=raw.split(':'), entry=parseCommercialMoney(field(f,'entry'));
 const ok=f.get('confirmed')==='on'&&entry!==null&&await createCommercialCondition(code,field(f,'code').toUpperCase(),field(f,'method'),1,entry,0,raw?offerCode:null,raw?Number(offerVersion):null,true);
 finish('offers',ok,'condition',code);
}
async function toggleCondition(f:FormData){'use server';
 const code=field(f,'code'),version=Number(f.get('version')),operation=field(f,'operation');
 const ok=f.get('confirmed')==='on'&&(operation==='activate'?await activateCommercialCondition(code,version):operation==='deactivate'?await deactivateCommercialCondition(code,version):false);
 finish('offers',ok,'conditionStatus',field(f,'productCode'));
}
async function endOffer(f:FormData){'use server';
 const ok=f.get('confirmed')==='on'&&await deactivateCommercialOffer(field(f,'code'),Number(f.get('version')));
 finish('offers',ok,'offerStatus',field(f,'productCode'));
}
const success:Record<string,string>={product:'Produto cadastrado com composição e preço.',composition:'Composição atualizada.',price:'Novo preço de tabela registrado.',offer:'Oferta registrada.',condition:'Condição cadastrada e ativada.',conditionStatus:'Status da condição atualizado.',offerStatus:'Oferta encerrada.'};
const failure:Record<string,string>={product:'Confira o código único, nome, preço e os serviços com vigência definida.',composition:'Selecione pelo menos um serviço, informe as vigências e confira se a versão ainda é atual.',price:'Informe um valor positivo diferente do preço atual.',offer:'Verifique o código, a data futura e o preço promocional (não superior ao preço de tabela).',condition:'Confira o código, a campanha vigente e a entrada mínima. Apenas Pix e cartão em uma parcela, sem juros.',conditionStatus:'A condição pode estar vencida, incompatível com as regras V1 ou vinculada a uma oferta encerrada.',offerStatus:'A oferta pode já estar encerrada.'};
function Confirmation({children}:{children:ReactNode}){return <label className={styles.confirm}><input type="checkbox" name="confirmed" required/><span>{children}</span></label>}
function TermsFields({current=[]}:{current?:readonly CompositionTerm[]}){
 return <div className={styles.fields}>{commercialServices.map(code=>{
  const value=current.find(x=>x.serviceCode===code);
  return <fieldset key={code} className={styles.fieldset}><legend>{serviceLabels[code]}</legend><label>Inclusão e vigência<select name={code} defaultValue={value?.durationMode??'EXCLUDED'}><option value="EXCLUDED">Não incluído</option><option value="UNCONFIGURED" disabled>A definir</option><option value="FOLLOW_PRODUCT">Mesma vigência do produto</option><option value="FIXED_MONTHS">Vigência própria</option></select></label><label>Meses (se vigência própria)<input type="number" name={code+'_months'} min={1} max={120} defaultValue={value?.durationMonths??''}/></label></fieldset>;
 })}</div>;
}
function Pill({good,children}:{good:boolean;children:ReactNode}){return <span className={good?styles.good:styles.warn}>{children}</span>}
export default async function CommercialCatalog({searchParams}:{searchParams:Promise<{view?:string;saved?:string;operation?:string;product?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const q=await searchParams;
 const view=q.view==='offers'?'offers':'catalog';
 const now=new Date();
 const products=await prisma.mentoryCommercialProduct.findMany({orderBy:{name:'asc'},include:{compositions:{orderBy:{version:'desc'},include:{services:true}},conditions:{orderBy:[{code:'asc'},{version:'desc'}]},prices:{orderBy:{version:'desc'},include:{offers:{orderBy:{version:'desc'}}}}}});
 const records=products.map(product=>{
  const current=product.prices.find(price=>price.effectiveAt<=now);
  const composition=product.compositions[0];
  const ready=!!composition?.services.length&&composition.services.every(s=>s.durationMode==='FOLLOW_PRODUCT'||s.durationMode==='FIXED_MONTHS'&&s.durationMonths!==null&&s.durationMonths>0);
  const offers=product.prices.flatMap(price=>price.offers.map(offer=>({...offer,listCents:price.amountCents,valid:product.active&&offer.active&&price.effectiveAt<=now&&isCurrentWindow(offer,now)})));
  const conditions=product.conditions.map(c=>{
   const offer=c.offerCode?offers.find(o=>o.code===c.offerCode&&o.version===c.offerVersion):undefined;
   const amount=c.offerCode?offer?.amountCents:current?.amountCents;
   const compatible=product.active&&(!c.offerCode||!!offer?.valid)&&usableCondition({...c,active:true},now,amount);
   return {...c,compatible,available:c.active&&compatible&&ready,offer};
  });
  return {product,current,composition,ready,offers,conditions};
 });
 const activeProducts=records.filter(r=>r.product.active);
 const liveOffers=records.reduce((n,r)=>n+r.offers.filter(o=>o.valid).length,0);
 const sellable=activeProducts.filter(r=>r.conditions.some(c=>c.available&&c.offerCode!=='MENTORY_RENEWAL')).length;
 const navigation=[{href:root,label:'Produtos e serviços',active:view==='catalog'},{href:root+'?view=offers',label:'Ofertas e pagamentos',active:view==='offers'},{href:root+'/simulador',label:'Simulador'},{href:root+'/propostas',label:'Propostas e contratos'},{href:'/mentory/admin/usuarios?access=1',label:'Assinaturas e acessos'},{href:'/mentory/admin/financeiro',label:'Central Financeira'}];
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
 <div className={styles.page}>
 <header className="page-heading"><span className="eyebrow">GESTÃO COMERCIAL</span><h1>{view==='catalog'?'Produtos e serviços':'Ofertas e pagamentos'}</h1><p>{view==='catalog'?'Gerencie o catálogo, os preços e a vigência de cada serviço.':'Configure ofertas vigentes e condições para novas vendas.'}</p><a className="btn btn-primary" href={root+'/simulador'}>Nova proposta</a></header>
 <nav className={styles.tabs} aria-label="Gestão comercial">{navigation.map(item=><a key={item.href} href={item.href} aria-current={item.active?'page':undefined}>{item.label}</a>)}</nav>
 <div className={styles.metrics}>{[['Produtos ativos',activeProducts.length],['Disponíveis para nova venda',sellable],['Ofertas vigentes',liveOffers]].map(([label,value])=><div key={label} className={styles.metric}><span>{label}</span><strong>{value}</strong></div>)}</div>
 {q.saved&&<div role={q.saved==='yes'?'status':'alert'} className={q.saved==='yes'?styles.success:styles.error}>{(q.saved==='yes'?success:failure)[q.operation??'']??(q.saved==='yes'?'Registro salvo.':'Operação não realizada. Confira os dados.')}</div>}
 {view==='catalog'&&<details className={styles.panel} open={q.saved==='no'&&q.operation==='product'?true:undefined}><summary>+ Cadastrar produto</summary><form action={saveProduct} className={styles.form}><div className={styles.fields}><label>Nome do produto<input name="name" required minLength={3} maxLength={150}/></label><label>Código interno<input name="code" required maxLength={40} placeholder="NOVO_PRODUTO" pattern="[A-Za-z][A-Za-z0-9_]{1,39}"/></label><label>Vigência em meses<input name="months" type="number" min={1} max={120} required/></label><label>Preço de tabela (R$)<input name="amount" inputMode="decimal" required placeholder="0,00"/></label></div><h3>Serviços incluídos</h3><TermsFields/><Confirmation>Confirmo o cadastro do produto, preço e composição.</Confirmation><button className="btn btn-primary">Cadastrar produto</button></form></details>}
 {records.length===0&&<section className={styles.panel}>Nenhum produto cadastrado.</section>}
 {records.map(({product,current,composition,ready,offers,conditions})=>{
  const available=conditions.filter(c=>c.available&&c.offerCode!=='MENTORY_RENEWAL');
  const validOffers=offers.filter(o=>o.valid);
  const expected=product.code==='MENTORY'?{months:6,list:null,services:{MENTORY:6,PCR:12,WHATSAPP_CLOSED:6}}:product.code==='PCR'?{months:null,list:24900,services:null}:product.code==='WHATSAPP_CLOSED'?{months:12,list:49900,services:null}:null;
  const mismatches:string[]=[];
  if(expected?.months&&product.accessMonths!==expected.months)mismatches.push('Vigência aprovada: '+expected.months+' meses.');
  if(expected?.list&&current?.amountCents!==expected.list)mismatches.push('Preço aprovado: '+money(expected.list)+'.');
  if(expected?.services){for(const [code,months] of Object.entries(expected.services)){
   const term=composition?.services.find(x=>x.serviceCode===code);
   const effective=term?.durationMode==='FOLLOW_PRODUCT'?product.accessMonths:term?.durationMode==='FIXED_MONTHS'?term.durationMonths:null;
   if(effective!==months)mismatches.push(serviceLabels[code]+': vigência aprovada de '+months+' meses.');
  }}
  if(product.code==='MENTORY'&&!validOffers.some(o=>o.code==='MENTORY_RENEWAL'&&o.amountCents===360000))mismatches.push('Confira a oferta de renovação aprovada de R$ 3.600,00.');
  const status=product.active?(ready&&available.length?'Disponível':!ready?'Composição incompleta':'Sem condição vigente'):'Inativo';
  const matching=q.product===product.code&&q.saved==='no';
  return <section key={product.code} id={product.code} className={styles.panel}>
   <div className={styles.productHead}><div><h2>{product.name}</h2><p>{product.accessMonths} meses · {product.currency}</p></div><Pill good={status==='Disponível'}>{status}</Pill></div>
   {mismatches.length>0&&<div className={styles.error}><b>Configuração a conferir</b><ul>{mismatches.map(m=><li key={m}>{m}</li>)}</ul></div>}
   {view==='catalog'?<>
    <div className={styles.overview}><div className={styles.price}><span>Preço de tabela vigente</span><strong>{current?money(current.amountCents):'Sem preço'}</strong>{current&&<small>Desde {date(current.effectiveAt)}</small>}</div><div><h3>Serviços incluídos</h3>{!composition?.services.length?<p>Composição não cadastrada.</p>:<ul className={styles.services}>{composition.services.map(s=><li key={s.serviceCode}><span>{serviceLabels[s.serviceCode]??s.serviceCode}</span><b>{s.durationMode==='FOLLOW_PRODUCT'?product.accessMonths+' meses':s.durationMode==='FIXED_MONTHS'&&s.durationMonths?s.durationMonths+' meses':'A definir'}</b></li>)}</ul>}</div></div>
    <div className={styles.actions}><a className="btn btn-outline" href={root+'?view=offers#'+encodeURIComponent(product.code)}>Ofertas e pagamentos ({validOffers.length})</a>{available.length>0&&<a className="btn btn-outline" href={root+'/simulador?product='+encodeURIComponent(product.code)}>Simular venda</a>}</div>
    {product.active&&<details className={styles.disclosure} open={matching&&q.operation==='price'?true:undefined}><summary>Alterar preço de tabela</summary><form action={savePrice} className={styles.form}><input type="hidden" name="productCode" value={product.code}/><label>Novo valor em reais<input name="amount" inputMode="decimal" required placeholder="0,00"/></label><Confirmation>Confirmo o novo preço para vendas futuras. O histórico e os contratos existentes serão preservados.</Confirmation><button className="btn btn-primary">Registrar novo preço</button></form></details>}
    {product.active&&<details className={styles.disclosure} open={matching&&q.operation==='composition'?true:undefined}><summary>Alterar composição e vigências</summary><form action={saveComposition} className={styles.form}><input type="hidden" name="productCode" value={product.code}/><input type="hidden" name="version" value={composition?.version??0}/><TermsFields current={composition?.services}/><Confirmation>Confirmo a nova composição para propostas futuras. Contratos existentes não serão alterados.</Confirmation><button className="btn btn-primary">Salvar composição</button></form></details>}
    <details className={styles.disclosure}><summary>Histórico de preços e composições</summary><div className={styles.history}>{product.prices.map(p=><div key={p.version} className={styles.line}><span>{date(p.effectiveAt)} · V{p.version}{p.version===current?.version?' · Vigente':''}</span><b>{money(p.amountCents)}</b></div>)}{product.compositions.map(c=><div key={c.version} className={styles.historyComposition}><b>Composição V{c.version}{c.version===composition?.version?' · Atual':''}</b>{c.services.map(s=><p key={s.serviceCode}>{serviceLabels[s.serviceCode]??s.serviceCode} · {s.durationMode==='FOLLOW_PRODUCT'?product.accessMonths+' meses':s.durationMode==='FIXED_MONTHS'?s.durationMonths+' meses':'A definir'}</p>)}</div>)}</div></details>
   </>:<>
    <div className={styles.sectionHeading}><h3>Ofertas vigentes</h3><span>{current?money(current.amountCents)+' de tabela':'Sem preço de tabela'}</span></div>
    {validOffers.length===0&&<p>Nenhuma oferta vigente. É possível utilizar o preço de tabela com uma condição ativa.</p>}
    <div className={styles.cards}>{validOffers.map(o=><article key={o.code+':'+o.version} className={styles.item}><div className={styles.productHead}><h4>{campaignLabel(o.code)}</h4><Pill good>Vigente</Pill></div><strong className={styles.amount}>{money(o.amountCents)}</strong><p>{o.endsAt?'Até '+date(o.endsAt):'Sem encerramento definido'} · V{o.version}</p>{o.listCents>0&&<p>{((o.listCents-o.amountCents)/o.listCents*100).toLocaleString('pt-BR',{maximumFractionDigits:2})}% de desconto sobre a tabela da oferta</p>}<details className={styles.disclosure}><summary>Encerrar oferta</summary><form action={endOffer} className={styles.form}><input type="hidden" name="code" value={o.code}/><input type="hidden" name="version" value={o.version}/><input type="hidden" name="productCode" value={product.code}/><Confirmation>Confirmo o encerramento para novas propostas.</Confirmation><button className="btn btn-outline">Encerrar</button></form></details></article>)}</div>
    {product.active&&<details className={styles.disclosure} open={matching&&q.operation==='offer'?true:undefined}><summary>+ Nova oferta</summary><form action={saveOffer} className={styles.form}><input type="hidden" name="productCode" value={product.code}/><div className={styles.fields}><label>Código da campanha<input name="code" required maxLength={40} pattern="[A-Za-z][A-Za-z0-9_]{1,39}"/></label><label>Preço promocional (R$)<input name="amount" required inputMode="decimal"/></label><label>Último dia (opcional)<input type="date" name="endsAt"/></label></div><Confirmation>Confirmo a oferta. Reutilizar o código encerra a versão anterior, sem alterar contratos.</Confirmation><button className="btn btn-primary">Publicar oferta</button></form></details>}
    <div className={styles.sectionHeading}><h3>Condições de pagamento</h3><span>Pix ou cartão · 1 parcela sem juros</span></div>
    {conditions.length===0&&<p>Nenhuma condição registrada.</p>}
    <div className={styles.cards}>{conditions.filter(c=>c.active||c.version===Math.max(...conditions.filter(x=>x.code===c.code).map(x=>x.version))).map(c=><article className={styles.item} key={c.code+':'+c.version}><div className={styles.productHead}><h4>{paymentLabels[c.method]??c.method}</h4><Pill good={c.available}>{c.available?'Disponível':c.active?'Indisponível':'Inativa'}</Pill></div><p>{c.offerCode?campaignLabel(c.offerCode):'Preço de tabela'} · V{c.version} · {c.code}</p><p>Entrada mínima {money(c.minEntryCents)} · {c.interestBps/100}% juros</p>{c.active&&!c.available&&<small>{!ready?'Composição incompleta.':!c.compatible?'Meio, vigência, preço ou condição incompatíveis.':'Indisponível.'}</small>}<details className={styles.disclosure}><summary>{c.active?'Desativar':'Ativar'} condição</summary><form action={toggleCondition} className={styles.form}><input type="hidden" name="productCode" value={product.code}/><input type="hidden" name="code" value={c.code}/><input type="hidden" name="version" value={c.version}/><input type="hidden" name="operation" value={c.active?'deactivate':'activate'}/><Confirmation>Confirmo a alteração para novas propostas.</Confirmation><button className="btn btn-outline" disabled={!c.active&&(!c.compatible||!isV1PaymentMethod(c.method))}>{c.active?'Desativar':'Ativar'}</button></form></details></article>)}</div>
    {product.active&&<details className={styles.disclosure} open={matching&&q.operation==='condition'?true:undefined}><summary>+ Nova condição de pagamento</summary><form action={saveCondition} className={styles.form}><input type="hidden" name="productCode" value={product.code}/><div className={styles.fields}><label>Código da condição<input name="code" required maxLength={40} pattern="[A-Za-z][A-Za-z0-9_]{1,39}"/></label><label>Preço utilizado<select name="offer"><option value="">Tabela vigente</option>{validOffers.map(o=><option key={o.code+':'+o.version} value={o.code+':'+o.version}>{campaignLabel(o.code)} · {money(o.amountCents)}</option>)}</select></label><label>Meio de pagamento<select name="method"><option value="PIX">Pix</option><option value="CREDIT_CARD">Cartão de crédito</option></select></label><label>Entrada mínima (R$)<input name="entry" inputMode="decimal" defaultValue="0,00" required/></label></div><Confirmation>Confirmo a ativação imediata em uma parcela, sem juros. A versão anterior do mesmo código será desativada.</Confirmation><button className="btn btn-primary">Cadastrar e ativar</button></form></details>}
    <details className={styles.disclosure}><summary>Histórico de ofertas e condições</summary><div className={styles.history}>{offers.filter(o=>!o.valid).map(o=><div key={o.code+':'+o.version} className={styles.line}><span>{campaignLabel(o.code)} V{o.version} · Não vigente</span><b>{money(o.amountCents)}</b></div>)}{conditions.map(c=><div key={c.code+':'+c.version} className={styles.line}><span>{c.code} V{c.version} · {paymentLabels[c.method]??c.method}</span><b>{c.available?'Disponível':c.active?'Indisponível':'Inativa'}</b></div>)}</div></details>
   </>}
  </section>;
 })}
 </div></Shell>;
}
