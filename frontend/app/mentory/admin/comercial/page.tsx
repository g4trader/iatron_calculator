import {redirect} from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {createCommercialPrice,createCommercialProduct,createCommercialOffer} from '@/lib/mentory/commercial-admin';
import {prisma} from '@/lib/prisma';
export const dynamic='force-dynamic';
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const date=(d:Date|null)=>d?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo'}).format(d):'Não definida';
export default async function CommercialCatalog({searchParams}:{searchParams:Promise<{saved?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const products=await prisma.mentoryCommercialProduct.findMany({orderBy:{name:'asc'},include:{prices:{orderBy:{version:'desc'},include:{offers:{orderBy:{version:'desc'}}}}}});
 const now=new Date();const q=await searchParams;
 async function savePrice(form:FormData){'use server';const raw=String(form.get('amount')??'').trim().replace(',','.');const valid=/^\d{1,8}(\.\d{1,2})?$/.test(raw);const cents=valid?Math.round(Number(raw)*100):0;const ok=await createCommercialPrice(String(form.get('productCode')??''),cents);redirect('/mentory/admin/comercial?saved='+(ok?'yes':'no'));}
 function cents(form:FormData){const raw=String(form.get('amount')??'').trim().replace(',','.');return /^\d{1,8}(\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):0;}
 async function saveProduct(form:FormData){'use server';const ok=await createCommercialProduct(String(form.get('code')??'').trim().toUpperCase(),String(form.get('name')??''),Number(form.get('months')),cents(form));redirect('/mentory/admin/comercial?saved='+(ok?'yes':'no'));}
 async function saveOffer(form:FormData){'use server';const raw=String(form.get('endsAt')??'');const end=raw?new Date(raw+'T23:59:59-03:00'):null;const valid=!raw||(/^\d{4}-\d{2}-\d{2}$/.test(raw)&&Number.isFinite(end?.getTime())&&new Date(raw+'T00:00:00Z').toISOString().slice(0,10)===raw);const ok=valid&&await createCommercialOffer(String(form.get('productCode')??''),String(form.get('code')??'').trim().toUpperCase(),cents(form),end);redirect('/mentory/admin/comercial?saved='+(ok?'yes':'no'));}
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
 <div className="page-heading"><span className="eyebrow">GESTÃO COMERCIAL</span><h1>Produtos e serviços</h1><p>Preços oficiais, campanhas e histórico comercial.</p></div>
 <div style={{display:'grid',gap:16}}>
 {q.saved&&<p role="status">{q.saved==="yes"?"Registro comercial salvo.":"Registro não salvo. Confira os dados ou tente novamente."}</p>}
 <section className="panel" style={{padding:16}}><details><summary className="btn btn-primary">+ Novo produto</summary><form action={saveProduct} style={{display:'grid',gap:12,marginTop:12}}><label>Código<input name="code" required maxLength={40} placeholder="NOVO_PRODUTO"/></label><label>Nome<input name="name" required minLength={3} maxLength={150}/></label><label>Meses de acesso<input name="months" type="number" min={1} max={120} required/></label><label>Preço de tabela (R$)<input name="amount" inputMode="decimal" required/></label><button className="btn btn-primary">Cadastrar produto</button></form></details></section>
 {products.length===0&&<section className="panel" style={{padding:20}}>Nenhum produto cadastrado.</section>}
 {products.map(product=><section className="panel" key={product.code} style={{padding:20,display:'grid',gap:16}}>
 <header><span className="eyebrow">{product.code} · {product.active?'Ativo':'Inativo'}</span><h2>{product.name}</h2><p>{product.accessMonths} meses de acesso · {product.currency}</p></header>
 {product.active&&<details><summary className="btn btn-primary">Novo preço de tabela</summary><form action={savePrice} style={{display:"grid",gap:12,marginTop:12}}><input type="hidden" name="productCode" value={product.code}/><label>Valor em reais<input name="amount" inputMode="decimal" required placeholder="6000,00"/></label><p>Cria uma nova versão sem alterar ofertas e preços anteriores.</p><button className="btn btn-primary">Registrar nova versão</button></form></details>}
 {product.active&&<details><summary className="btn">Nova oferta promocional</summary><form action={saveOffer} style={{display:'grid',gap:12,marginTop:12}}><input type="hidden" name="productCode" value={product.code}/><label>Código da campanha<input name="code" required maxLength={40}/></label><label>Preço promocional (R$)<input name="amount" inputMode="decimal" required/></label><label>Último dia da campanha (opcional)<input type="date" name="endsAt"/></label><p>Reutilizar um código cria nova versão e encerra a versão ativa anterior.</p><button className="btn btn-primary">Registrar oferta</button></form></details>}
 {product.prices.map(price=><div key={price.version} style={{borderTop:'1px solid rgba(128,145,165,.25)',paddingTop:16,display:'grid',gap:12}}>
 <div><small>Preço de tabela · versão {price.version}</small><h3 style={{fontSize:26,margin:'6px 0'}}>{money(price.amountCents)}</h3><small>Vigência: {date(price.effectiveAt)}</small></div>
 {price.offers.map(offer=>{const active=product.active&&offer.active&&price.effectiveAt<=now&&(!offer.startsAt||offer.startsAt<=now)&&(!offer.endsAt||offer.endsAt>now);return <div key={offer.code+':'+offer.version} style={{padding:14,border:'1px solid rgba(128,145,165,.25)',borderRadius:12}}>
 <small>{offer.code==='MENTORY_LAUNCH'?'Lançamento':offer.code} · versão {offer.version} · {active?'Vigente':'Não vigente'}</small><h3 style={{fontSize:26,margin:'6px 0'}}>{money(offer.amountCents)}</h3><p>{offer.amountCents<=price.amountCents?((price.amountCents-offer.amountCents)/price.amountCents*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'% de desconto':'Preço acima da tabela'}</p><small>Início: {date(offer.startsAt)} · Encerramento: {date(offer.endsAt)}</small>
 </div>})}
 </div>)}
 </section>)}
 <section className="panel" style={{padding:20}}><h2>Condições comerciais</h2><p>Venda consultiva. Parcelamento, meios de pagamento, juros e renovação ainda não homologados.</p><p>Os valores do catálogo não representam vendas nem recebimentos.</p></section>
 </div></Shell>;
}
