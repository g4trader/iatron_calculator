import {redirect} from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
export const dynamic='force-dynamic';
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const date=(d:Date|null)=>d?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo'}).format(d):'Não definida';
export default async function CommercialCatalog(){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const products=await prisma.mentoryCommercialProduct.findMany({orderBy:{name:'asc'},include:{prices:{orderBy:{version:'desc'},include:{offers:{orderBy:{version:'desc'}}}}}});
 const now=new Date();
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
 <div className="page-heading"><span className="eyebrow">GESTÃO COMERCIAL</span><h1>Produtos e serviços</h1><p>Preços oficiais, campanhas e histórico comercial.</p></div>
 <div style={{display:'grid',gap:16}}>
 {products.length===0&&<section className="panel" style={{padding:20}}>Nenhum produto cadastrado.</section>}
 {products.map(product=><section className="panel" key={product.code} style={{padding:20,display:'grid',gap:16}}>
 <header><span className="eyebrow">{product.code} · {product.active?'Ativo':'Inativo'}</span><h2>{product.name}</h2><p>{product.accessMonths} meses de acesso · {product.currency}</p></header>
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
