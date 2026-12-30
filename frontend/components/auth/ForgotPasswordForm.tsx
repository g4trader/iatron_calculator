"use client";

import Link from "next/link";
import { useState, useRef } from "react";

export function ForgotPasswordForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isPending, setPending] = useState(false);
  const submitting = useRef(false);

  return (
    <form
      className="mt-8 grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (submitting.current) return;
        setMessage("");
        setError("");
        const formData = new FormData(event.currentTarget);

        submitting.current = true;
        setPending(true);
        try {
          const response = await fetch("/api/auth/forgot-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: String(formData.get("email") ?? "") })
          });
          const data = await response.json();
          if (!response.ok) {
            setError(data.error ?? "Não foi possível processar o pedido.");
            return;
          }
          setMessage(data.message);
        } catch {
          setError("Não foi possível concluir. Verifique sua conexão e tente novamente.");
        } finally {
          submitting.current = false;
          setPending(false);
        }
      }}
    >
      <label className="grid gap-2 text-sm font-semibold text-slate-300">
        Email
        <input className="h-12 rounded-md border border-cyan-300/15 bg-slate-950 px-4 text-white outline-none transition focus:border-cyan-300/60" name="email" type="email" autoComplete="email" required disabled={isPending} />
      </label>
      {error ? <p role="alert" className="text-sm font-semibold text-red-200">{error}</p> : null}
      {message ? <p role="status" className="rounded-md border border-cyan-300/15 bg-cyan-300/[0.06] p-3 text-sm font-semibold text-cyan-100">{message}</p> : null}
      <button className="h-12 rounded-md bg-cyan-300 text-sm font-black text-slate-950 transition hover:bg-cyan-200 disabled:opacity-70" disabled={isPending} type="submit">
        {isPending ? "Enviando..." : "Enviar link de redefinição"}
      </button>
      {(message || error) && <a href="https://wa.me/5551999845556" target="_blank" rel="noopener noreferrer" className="text-center text-sm font-semibold text-cyan-300">Falar com o suporte</a>}
      <Link href="/minha-pediatron" className="text-center text-sm font-semibold text-slate-300 hover:text-white">
        Voltar para login
      </Link>
    </form>
  );
}

