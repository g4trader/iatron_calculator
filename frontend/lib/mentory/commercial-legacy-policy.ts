export function allowsLegacyCommercialAccess(renew: unknown, activePaidLegacy: boolean): boolean {
 return renew === true && activePaidLegacy;
}
