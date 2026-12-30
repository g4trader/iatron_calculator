"use client";

import Link from "next/link";
import { useRef, useState } from "react";

export function VerifyEmailForm({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const valid = token.length >= 20 && token.length <= 128;
  return (
    <div className="mt-8 grid gap-4">
      {!valid && <p role="alert" className="text-sm font-semibold text-red-200">Link inválido. Solicite uma nova verificação.</p>}
      {error && <p role="alert" className="text-sm font-semibold text-red-200">{error}</p>}
      {verified ? (
        <>
          <p role="status" className="rounded-md border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm font-semibold text-emerald-100">E-mail confirmado! Você já pode entrar.</p>
          <Link className="portal-primary" href="/minha-pediatron?verified=1">Entrar na minha conta</Link>
        </>
      ) : (
        <>
          {valid && <button disabled={pending} type="button" className="portal-primary" onClick={async () => {
            if (busy.current) return;
            busy.current = true;
            setPending(true);
            setError("");
            try {
              const response = await fetch("/api/auth/verify-email", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token })
              });
              const data = await response.json();
              if (!response.ok) setError(data.error ?? "Não foi possível confirmar agora.");
              else setVerified(true);
            } catch {
              setError("Não foi possível concluir. Verifique sua conexão e tente novamente.");
            } finally {
              busy.current = false;
              setPending(false);
            }
          }}>{pending ? "Confirmando..." : "Confirmar meu e-mail"}</button>}
          <Link className="text-center text-sm font-semibold text-cyan-300" href="/resend-verification">Solicitar novo link</Link>
          <Link className="text-center text-sm font-semibold text-slate-300" href="/minha-pediatron">Voltar para o login</Link>
        </>
      )}
    </div>
  );
}
