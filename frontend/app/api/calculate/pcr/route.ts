import { NextResponse } from "next/server";
import { z } from "zod";
import { calculatePcrLocally } from "@/lib/pcr-calculation-engine";
import { pcrCalculationDate } from "@/lib/pcr-calculation-date";
import { prisma } from "@/lib/prisma";
import type { PcrCalculationResponse } from "@/types/calculations";

import { getCurrentUser } from "@/lib/authz";
import { requirePremiumAccess, CommercialAccessError } from "@/lib/commercial-access";

export const runtime = "nodejs";

const calculationRequestSchema = z.object({
  pesoKg: z.number().positive(),
  idadeAnos: z.number().int().min(0),
  idadeMeses: z.number().int().min(0).max(11)
});

function backendBaseUrl() {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080").replace(/\/$/, "");
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({error:"Autenticação necessária."},{status:401});
  try { await requirePremiumAccess(user.id,"calculator_pcr"); } catch(error) { if(error instanceof CommercialAccessError) return NextResponse.json({error:"Licença clínica necessária."},{status:error.status}); throw error; }
  const payload = calculationRequestSchema.safeParse(await request.json().catch(() => null));
  if (!payload.success) {
    return NextResponse.json({ error: "Dados inválidos para cálculo." }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  let result: PcrCalculationResponse;
  let source = "backend";

  try {
    const response = await fetch(`${backendBaseUrl()}/calculate/pcr`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload.data),
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) throw new Error("PCR backend unavailable");
    result = await response.json();
  } catch {
    source = "local-fallback";
    result = calculatePcrLocally(payload.data);
  } finally {
    clearTimeout(timeout);
  }

  const timestamp = new Date();
  const calculationDate = pcrCalculationDate(timestamp);
  // Persist only the worksheet date and authenticated actor in the existing
  // audit register. Never store the patient's name or clinical parameters here.
  let dateRecorded = true;
  try {
    await prisma.mentoryAuditLog.create({
      data: {
        actorId: user.id,
        action: "pcr.calculation.generated",
        entityId: "calculator_pcr",
        timestamp,
        metadata: { calculationDate }
      }
    });
  } catch {
    dateRecorded = false;
    console.error("PCR calculation date audit write failed");
  }

  return NextResponse.json({ ...result, calculationDate, dateRecorded }, {
    status: 200,
    headers: {
      "cache-control": "no-store",
      "x-pcr-calculation-source": source
    }
  });
}
