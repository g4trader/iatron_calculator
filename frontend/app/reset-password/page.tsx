import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { PortalAuthFrame } from "../minha-pediatron/PortalAuthFrame";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams?: Promise<{ token?: string; invite?: string }> }) {
  const params = await searchParams;
  const token = typeof params?.token === "string" ? params.token : "";
  const invite = typeof params?.invite === "string" ? params.invite : undefined;

  return (
    <PortalAuthFrame>
          <h1 className="text-3xl font-black text-white">{invite ? "Ative sua conta Pediatron." : "Defina uma nova senha."}</h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">{invite ? "Defina sua senha para confirmar seu e-mail e ativar seu acesso." : "O link é de uso único e expira por segurança."}</p>
          {token ? (
            <ResetPasswordForm token={token} invite={invite} />
          ) : (
            <div className="mt-8 rounded-md border border-red-300/25 bg-red-400/10 p-4 text-sm font-semibold text-red-100">
              Link inválido. <Link className="underline" href="/forgot-password">Solicite uma nova redefinição de senha.</Link>
            </div>
          )}
    </PortalAuthFrame>
  );
}


