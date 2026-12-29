export const userDirectory = '/mentory/admin/usuarios';

export function userProfileHref(id: string, section = 'cadastro', feedback: Record<string, string> = {}) {
  const params = new URLSearchParams({ tab: section, ...feedback });
  return `${userDirectory}/${encodeURIComponent(id)}?${params.toString()}#${section}`;
}

export function legacyAccessHref(params: { user?: string; q?: string; product?: string; status?: string; mode?: string; page?: string; message?: string; error?: string }) {
  const feedback = Object.fromEntries(Object.entries({ message: params.message, error: params.error }).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && !!entry[1]));
  if (params.user && typeof params.user === 'string') return userProfileHref(params.user, 'acessos', feedback);
  const query = new URLSearchParams({ access: '1', ...feedback });
  for (const key of ['q', 'product', 'status', 'mode', 'page'] as const) {
    if (typeof params[key] === 'string' && params[key]) query.set(key, params[key]);
  }
  return `${userDirectory}?${query}`;
}

export const profileSections = {
  'visao-geral': ['acompanhamento'],
  cadastro: [],
  acessos: ['servicos', 'matriculas', 'licencas'],
  permissoes: [],
  comercial: ['contratos'],
  jornada: ['onboarding', 'interacoes', 'tarefas', 'suporte', 'aprendizagem'],
  historico: [],
} as const;

export function resolveProfileSection(hash: string, available: readonly string[], fallback: string) {
  const anchor = hash.replace(/^#/, '');
  // The historical #acompanhamento link meant overview, not the new grouped tab.
  if (anchor === 'acompanhamento' && available.includes('visao-geral')) return 'visao-geral';
  if (available.includes(anchor)) return anchor;
  return available.find(id => (profileSections[id as keyof typeof profileSections] as readonly string[] | undefined)?.includes(anchor)) ?? fallback;
}
