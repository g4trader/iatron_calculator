export type Answer = string | number | boolean | string[];
export type Question = { id: string; label: string; required: boolean; kind: 'text' | 'single' | 'multiple' | 'scale' | 'consent'; options?: readonly string[]; sensitive?: boolean };
export type FormVersion = { key: string; version: number; status: 'draft' | 'published'; questions: readonly Question[] };
export type Validation = { answers: Record<string, Answer>; errors: Record<string, string> };
export function validateAnswers(form: FormVersion, input: unknown, submit = false): Validation {
  const answers: Record<string, Answer> = Object.create(null);
  const errors: Record<string, string> = Object.create(null);
  if (submit && form.status !== 'published') errors._form = 'Formulário indisponível.';
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    errors._form = 'Respostas inválidas.';
    return { answers, errors };
  }
  const values = input as Record<string, unknown>;
  const ids = new Set(form.questions.map(q => q.id));
  if (Object.keys(values).some(id => !ids.has(id))) errors._form = 'Campo desconhecido.';
  for (const q of form.questions) {
    const v = Object.prototype.hasOwnProperty.call(values, q.id) ? values[q.id] : undefined;
    if (v === undefined || v === null || v === '' || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length)) {
      if (submit && q.required) errors[q.id] = 'Preencha este campo.';
      continue;
    }
    let valid = false;
    switch (q.kind) {
      case 'text': valid = typeof v === 'string' && v.length <= 4000; break;
      case 'single': valid = typeof v === 'string' && !!q.options?.includes(v); break;
      case 'multiple': valid = Array.isArray(v) && v.every(x => typeof x === 'string' && q.options?.includes(x)) && new Set(v).size === v.length; break;
      case 'scale': valid = typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 5; break;
      case 'consent': valid = typeof v === 'boolean' && (!submit || !q.required || v); break;
    }
    if (!valid) errors[q.id] = 'Resposta inválida.';
    else answers[q.id] = typeof v === 'string' ? v.trim() : v as Answer;
  }
  return { answers, errors };
}
