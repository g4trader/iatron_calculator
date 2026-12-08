export const reminderDays=[30,15,7,1,0] as const;
export type ReminderDay=typeof reminderDays[number];
export function reminderIdentity(userId:string,expiresAt:Date,day:ReminderDay,email:string):string{
 return JSON.stringify([userId,expiresAt.toISOString(),day,email.trim().toLowerCase()]);
}
export function reminderDay(expiresAt:Date,now:Date):ReminderDay|null{
 const utcDay=(d:Date)=>Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
 const days=(utcDay(expiresAt)-utcDay(now))/86400000;
 return reminderDays.find(d=>d===days)??null;
}
