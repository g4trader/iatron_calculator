import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {redirect} from 'next/navigation';
import {isApplicationStatus} from '@/lib/mentory/application-status';
import type {BoardCandidate} from '@/lib/mentory/application-board';
import CandidateBoard from './CandidateBoard';
export const dynamic='force-dynamic';

type BoardRow={id:string;email:string;candidateName:string|null;status:string;revision:number;createdAt:Date;updatedAt:Date;hasAccount:boolean;matchingAccount:boolean};
export default async function Applications({searchParams}:{searchParams:Promise<{q?:string;status?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const params=await searchParams;
 const q=typeof params.q==='string'?params.q.trim().slice(0,254):'';
 const status=isApplicationStatus(params.status)?params.status:'ALL';
 // Project only CRM fields at the database boundary. Never send questionnaire answers or clinical reports to the board.
 const rows=await prisma.$queryRaw<BoardRow[]>`
  SELECT a.id,a.email,a.status,a.revision,a."createdAt",a."updatedAt",
    COALESCE(CASE WHEN jsonb_typeof(a.answers::jsonb->'name')='string' THEN NULLIF(BTRIM(a.answers::jsonb->>'name'),'') END,NULLIF(BTRIM(u.name),'')) AS "candidateName",
    (a."userId" IS NOT NULL) AS "hasAccount",
    EXISTS(SELECT 1 FROM "User" m WHERE LOWER(m.email)=LOWER(a.email)) AS "matchingAccount"
  FROM mentory_applications a
  LEFT JOIN "User" u ON u.id=a."userId"
  ORDER BY a."updatedAt" DESC,a.id DESC
 `;
 const cards:BoardCandidate[]=rows.map(r=>({id:r.id,email:r.email,name:r.candidateName?.slice(0,200)||r.email,status:r.status,revision:r.revision,createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString(),hasAccount:r.hasAccount,matchingAccount:r.matchingAccount}));
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
  <CandidateBoard initialCards={cards} initialSearch={q} initialStatus={status}/>
 </Shell>;
}
