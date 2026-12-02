export const commercialServices = ['MENTORY','PCR','WHATSAPP_CLOSED'] as const;
export type CommercialService = typeof commercialServices[number];
export const initialProductComposition: Readonly<Record<string,readonly CommercialService[]>> = Object.freeze({
 MENTORY:Object.freeze(['MENTORY','PCR','WHATSAPP_CLOSED'] as const),
 PCR:Object.freeze(['PCR'] as const),
 WHATSAPP_CLOSED:Object.freeze(['WHATSAPP_CLOSED'] as const)
});
export function validateServiceComposition(input:unknown): CommercialService[] | null {
 if(!Array.isArray(input)||input.length<1||input.length>commercialServices.length)return null;
 if(input.some(x=>!commercialServices.includes(x as CommercialService))||new Set(input).size!==input.length)return null;
 return commercialServices.filter(x=>input.includes(x));
}
export type ServiceGrant = {service:CommercialService;startsAt:Date;endsAt:Date;revokedAt:Date|null};
export function hasEffectiveService(grants:readonly ServiceGrant[],service:CommercialService,now:Date):boolean {
 return grants.some(g=>g.service===service&&g.startsAt<=now&&g.endsAt>now&&g.revokedAt===null);
}
