export const navigationSteps=['landing_view','application_click','launch_view','launch_click','premium_view','premium_click','application_start','application_step_1','application_step_2','application_step_3','application_step_4','application_step_5'] as const;
export type NavigationStep=typeof navigationSteps[number];
export function validFunnelSession(value:unknown):value is string{return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);}
export function validNavigationStep(value:unknown):value is NavigationStep{return typeof value==='string'&&(navigationSteps as readonly string[]).includes(value);}
