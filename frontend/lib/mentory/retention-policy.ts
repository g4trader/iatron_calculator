export const retentionMonths = { unsuccessfulApplication:12, studentProfile:24, onboarding:24, progress:24, support:24, negotiation:24, anonymizedClinicalNarrative:12, financialContract:60, securityAudit:12 } as const;
export type RetentionCategory = keyof typeof retentionMonths;
// Calendar months, UTC, clamped to the final day of the target month.
export function retentionDeadline(category:RetentionCategory, closedAt:Date):Date {
 if(!Number.isFinite(closedAt.getTime())) throw new Error('Invalid retention anchor');
 const d=new Date(closedAt.getTime()); const day=d.getUTCDate();
 d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+retentionMonths[category]);
 const last=new Date(d.getTime());last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
 d.setUTCDate(Math.min(day,last.getUTCDate()));return d;
}
export function eligibleForRetentionReview(category:RetentionCategory, closedAt:Date|null, now:Date, legalHold:boolean):boolean {
 return !legalHold && closedAt!==null && Number.isFinite(now.getTime()) && Number.isFinite(closedAt.getTime()) && retentionDeadline(category,closedAt).getTime()<=now.getTime();
}
// Eligibility is for review only; no deletion or anonymization is authorized here.
