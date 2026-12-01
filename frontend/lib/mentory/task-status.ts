export const taskStatuses = ["PENDING","IN_PROGRESS","COMPLETED","CANCELLED"] as const;
export type TaskStatus = typeof taskStatuses[number];
export const taskCategories = ["ONBOARDING","FOLLOW_UP","RENEWAL","SUPPORT","ENGAGEMENT"] as const;
export const taskPriorities = ["LOW","NORMAL","HIGH","URGENT"] as const;
export function canTransitionTask(from: string, to: string): boolean {
 return (from === "PENDING" && ["IN_PROGRESS","COMPLETED","CANCELLED"].includes(to)) ||
 (from === "IN_PROGRESS" && ["PENDING","COMPLETED","CANCELLED"].includes(to));
}
