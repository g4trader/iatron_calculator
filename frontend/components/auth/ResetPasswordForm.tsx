"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import { useState, useRef, useEffect } from "react";

export function ResetPasswordForm({ token, invite }: { token: string; invite?:string }) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isPending, setPending] = useState(false);
  const submitting = useRef(false);
  const router=useRouter();
  useEffect(()=>{
    if(!success)return;
    const timer=window.setTimeout(()=>router.replace("/minha-pediatron"),2500);
    return ()=>window.clearTimeout(timer);
  },[success,router]);
  if(success)return <div className="mt-8 grid gap-4"><p role="status" className="rounded-md border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm font-semibold text-emerald-100">{success} Você será direcionado para o login.</p><Link href="/minha-pediatron" className="h-12 rounded-md bg-cyan-300 text-sm font-black text-slate-950 flex items-center justify-center">Ir para o login agora</Link></div>;


  return (
    <form
      className="mt-8 grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (submitting.current || success) return;
        setError("");
        setSuccess("");
        const form = event.currentTarget;
        const formData = new FormData(form);
        const password = String(formData.get("password") ?? "");
        const confirmPassword = String(formData.get("confirmPassword") ?? "");

        if (password !== confirmPassword) {
          setError("As senhas não conferem.");
          return;
        }

        submitting.current = true;
        setPending(true);
        try {
          const response = await fetch("/api/auth/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, password, ...(invite?{invite}:{}) })
          });
          const data = await response.json();
          if (!response.ok) {
            setError(data.error ?? "Não foi possível redefinir a senha.");
            return;
          }
          setSuccess(data.message || (invite ? "Conta ativada com sucesso." : "Senha atualizada com sucesso."));
          form.reset();
        } catch {
          setError("Não foi possível concluir. Verifique sua conexão e tente novamente.");
        } finally {
          submitting.current = false;
          setPending(false);
        }
      }}
    >
      <label className="grid gap-2 text-sm font-semibold text-slate-300">
        Nova senha
        <input className="h-12 rounded-md border border-cyan-300/15 bg-slate-950 px-4 text-white outline-none transition focus:border-cyan-300/60" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required disabled={isPending || Boolean(success)} />
      </label>
      <label className="grid gap-2 text-sm font-semibold text-slate-300">
        Confirmar senha
        <input className="h-12 rounded-md border border-cyan-300/15 bg-slate-950 px-4 text-white outline-none transition focus:border-cyan-300/60" name="confirmPassword" type="password" autoComplete="new-password" minLength={10} maxLength={128} required disabled={isPending || Boolean(success)} />
      </label>
      {error ? <p role="alert" className="text-sm font-semibold text-red-200">{error}</p> : null}
      {success ? <p role="status" className="rounded-md border border-emerald-300/20 bg-emerald-300/10 p-3 text-sm font-semibold text-emerald-100">{success}</p> : null}
      <button className="h-12 rounded-md bg-cyan-300 text-sm font-black text-slate-950 transition hover:bg-cyan-200 disabled:opacity-70" disabled={isPending || Boolean(success)} type="submit">
        {isPending ? "Salvando..." : invite ? "Ativar minha conta" : "Redefinir senha"}
      </button>
      {error && <Link href={invite ? "https://wa.me/5551999845556" : "/forgot-password"} className="text-center text-sm font-semibold text-cyan-300">{invite ? "Solicitar novo convite ao suporte" : "Solicitar novo link"}</Link>}
      <Link href="/minha-pediatron" className="text-center text-sm font-semibold text-slate-300 hover:text-white">
        Ir para o login
      </Link>
    </form>
  );
}



