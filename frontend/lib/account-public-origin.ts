export const PEDIATRON_PUBLIC_ORIGIN='https://pediatron.com.br';
export function accountPublicOrigin(env:Record<string,string|undefined>=process.env){
 // Never email a Vercel preview hostname to real customers.
 if(env.VERCEL_ENV==='production'||env.IATRON_ENV==='production'||(env.NODE_ENV==='production'&&!['ci','test'].includes(env.IATRON_ENV??'')&&!['preview','development'].includes(env.VERCEL_ENV??'')))return PEDIATRON_PUBLIC_ORIGIN;
 return env.AUTH_URL||env.NEXTAUTH_URL||'http://localhost:3000';
}
