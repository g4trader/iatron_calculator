import { NextResponse } from "next/server";
import { z } from "zod";
import { acceptAccountInvite } from "@/lib/mentory/account-invite";
import { resetPassword } from "@/lib/account-auth";
import { enforceAuthRateLimit, rateLimitedResponse } from "@/lib/auth-request";

export const runtime = "nodejs";

const resetPasswordSchema = z.object({
  token: z.string().trim().min(20, "Token inválido.").max(128, "Token inválido."),
  invite: z.string().trim().min(20).max(128).optional(),
  password: z.string().min(10, "A senha deve ter pelo menos 10 caracteres.").max(128)
});

export async function POST(request: Request) {
  const parsed = resetPasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." }, { status: 400 });
  }

  const rateLimit = await enforceAuthRateLimit(request, "resetPassword", parsed.data.token.slice(0, 12));
  if (!rateLimit.result.allowed) return rateLimitedResponse(rateLimit.result.retryAfter);

  const result = parsed.data.invite
    ? await acceptAccountInvite({token:parsed.data.token,invite:parsed.data.invite,password:parsed.data.password}).catch(()=>({ok:false as const}))
    : await resetPassword(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: "Link inválido ou expirado." }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    message: parsed.data.invite ? "Conta ativada. Você já pode entrar." : "Senha redefinida. Você já pode entrar."
  });
}


