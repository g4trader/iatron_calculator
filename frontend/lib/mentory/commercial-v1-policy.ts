// Current V1 rules for NEW commercial quotes; persisted snapshots remain unchanged.
export const v1PaymentMethods = ['PIX','CREDIT_CARD'] as const;
export function isV1PaymentMethod(method: string) {
  return v1PaymentMethods.some(value => value === method);
}
export function parseCommercialMoney(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  const normalized = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(raw)
    ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(',', '.');
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 2147483647 ? cents : null;
}
export function commercialDateEnd(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== value) return null;
  return new Date(value + 'T23:59:59-03:00');
}
export function isCurrentWindow(item: {startsAt: Date | null; endsAt: Date | null}, now: Date) {
  return (!item.startsAt || item.startsAt <= now) && (!item.endsAt || item.endsAt > now);
}
export function usableCondition(c: { active: boolean; method: string; interestBps: number; maxInstallments: number; minEntryCents: number; startsAt: Date; endsAt: Date | null }, now: Date, amountCents: number | undefined) {
  return c.active && isCurrentWindow(c, now) && isV1PaymentMethod(c.method) &&
    c.interestBps === 0 && c.maxInstallments >= 1 && Number.isSafeInteger(amountCents) &&
    amountCents! > 0 && c.minEntryCents <= amountCents!;
}
export const paymentLabels: Record<string,string> = {PIX:'Pix',CREDIT_CARD:'Cartão de crédito',BOLETO:'Boleto',BANK_TRANSFER:'Transferência'};
export const serviceLabels: Record<string,string> = {MENTORY:'Mentoria',PCR:'Folha PCR',WHATSAPP_CLOSED:'WhatsApp fechado'};
export const campaignLabel = (code: string) => ({MENTORY_LAUNCH:'Lançamento',MENTORY_RENEWAL:'Renovação'} as Record<string,string>)[code] ?? code;
