import type { Metadata } from "next";
import { PortalAuthFrame } from "../minha-pediatron/PortalAuthFrame";
import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams?: Promise<{ token?: string }> }) {
  const params = await searchParams;
  const token = typeof params?.token === "string" ? params.token : "";
  // Rendering a link (including by email security scanners) cannot activate
  // the account. Only the explicit POST consumes the verification token.
  return (
    <PortalAuthFrame>
      <h1 className="text-3xl font-black text-white">Confirme seu e-mail.</h1>
      <p className="mt-3 text-sm leading-6 text-slate-400">Confirme o endereço para poder entrar na sua conta Pediatron.</p>
      <VerifyEmailForm token={token} />
    </PortalAuthFrame>
  );
}
