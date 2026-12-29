import { redirect } from 'next/navigation';
import { pageIdentity } from '@/lib/mentory/server';
import { legacyAccessHref } from '@/lib/mentory/admin-user-navigation';

export const dynamic = 'force-dynamic';

export default async function AccessPage({ searchParams }: {
  searchParams: Promise<{ q?: string; user?: string; product?: string; status?: string; mode?: string; page?: string; message?: string; error?: string }>;
}) {
  const actor = await pageIdentity();
  if (!actor.admin) redirect('/mentory/admin');
  redirect(legacyAccessHref(await searchParams));
}
