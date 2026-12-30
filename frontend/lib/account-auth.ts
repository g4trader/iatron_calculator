import {accountPublicOrigin} from '@/lib/account-public-origin';
import { Role, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { addMinutes, createRawToken, hashToken } from "@/lib/token";
import { sendEmail } from "@/lib/email";
import { auditAuthEvent } from "@/lib/audit";
import { trackFunnelEvent } from "@/lib/funnel";
import { auditSecurityEvent } from "@/lib/security-audit";

const EMAIL_VERIFICATION_TTL_MINUTES = 60 * 24;
const PASSWORD_RESET_TTL_MINUTES = 30;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function getAppUrl() {
  return accountPublicOrigin();
}

function buildUrl(path: string, token: string) {
  const url = new URL(path, getAppUrl());
  url.searchParams.set("token", token);
  return url.toString();
}

export async function createEmailVerificationToken(userId: string) {
  const rawToken = createRawToken();
  const tokenHash = hashToken(rawToken);

  await prisma.emailVerificationToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: addMinutes(new Date(), EMAIL_VERIFICATION_TTL_MINUTES)
    }
  });

  return rawToken;
}

export async function sendVerificationEmail(email: string, token: string) {
  const verificationUrl = buildUrl("/verify-email", token);
  await sendEmail({
    to: email,
    subject: "Confirme seu e-mail na Pediatron",
    text: `Confirme seu e-mail na Pediatron: ${verificationUrl}`,
    html: `<p>Confirme seu e-mail na Pediatron:</p><p><a href="${verificationUrl}">Verificar email</a></p>`
  });
}

export async function registerUser(input: { name?: string; email: string; password: string; context?: "mentory"; whatsapp?: string; termsAccepted?: boolean; privacyAcknowledged?: boolean; marketingConsent?: boolean }) {
  const email = normalizeEmail(input.email);
  auditAuthEvent("register_requested", { email });
  const existing = await prisma.user.findUnique({ where: { email }, include: { passwordCredential: true } });
  // Existing identities must use their original sign-in or recovery flow.
  if (existing) {
    return { ok: false as const, code: "EMAIL_IN_USE" as const };
  }

  const passwordHash = await hashPassword(input.password);
  let user;
  try {
    user = await prisma.user.create({
    data: {
      email,
      name: input.name?.trim() || null,
      role: Role.USER,
      whatsapp: input.whatsapp,
      termsAcceptedAt: input.termsAccepted ? new Date() : undefined,
      privacyAcknowledgedAt: input.privacyAcknowledged ? new Date() : undefined,
      marketingConsentAt: input.marketingConsent ? new Date() : undefined,
      passwordCredential: { create: { passwordHash } }
    }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ok: false as const, code: "EMAIL_IN_USE" as const };
    throw error;
  }

  if (input.context === 'mentory') {
    await trackFunnelEvent({ step: 'account_created', userId: user.id, source: 'mentory_registration', scope: 'mentory' });
  }
  let emailPending = false;
  try {
    const token = await createEmailVerificationToken(user.id);
    await sendVerificationEmail(email, token);
  } catch {
    // The identity exists; a provider outage must never turn a successful registration into a duplicate-account trap.
    emailPending = true;
    auditAuthEvent("verification_email_pending", { userId: user.id });
  }
  if (input.context === "mentory") {
    const communityUrl = process.env.PEDIATRON_OPEN_COMMUNITY_URL || "https://chat.whatsapp.com/IZfXGWubm5gKO9baqP2lWa";
    await sendEmail({
      to: email,
      subject: "Bem-vindo à comunidade aberta da Pediatron",
      text: `Seu cadastro na Pediatron foi criado. Participe da comunidade aberta: ${communityUrl}\n\nA venda da Ped Expert Mentory é consultiva. Para acessar a plataforma completa, confirme seu endereço de e-mail.`
    }).catch(() => auditAuthEvent("open_community_email_pending", { userId: user.id }));
  }
  await trackFunnelEvent({ step: "account_created", userId: user.id, source: "register", scope: "account" }).catch(() => null);
  return { ok: true as const, emailPending };
}

export async function verifyEmailToken(token: string) {
  const tokenHash = hashToken(token);
  const initial = await prisma.emailVerificationToken.findUnique({ where: { tokenHash }, select: { userId: true } });
  if (!initial) return { ok: false as const };

  // Serialize verification, invite acceptance and resends for this account.
  const userId = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${initial.userId}))`;
    const now = new Date();
    const user = await tx.user.findUnique({ where: { id: initial.userId }, select: { emailVerified: true } });
    if (!user || user.emailVerified) return null;
    const consumed = await tx.emailVerificationToken.updateMany({
      where: { tokenHash, userId: initial.userId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now }
    });
    if (consumed.count !== 1) return null;
    await tx.user.update({ where: { id: initial.userId }, data: { emailVerified: now } });
    await tx.emailVerificationToken.updateMany({ where: { userId: initial.userId, usedAt: null }, data: { usedAt: now } });
    return initial.userId;
  });
  if (!userId) return { ok: false as const };

  // A verified Mentory registration enters the manual-payment review workflow.
  // Notification failure must not undo a successful email verification.
  const intent = await prisma.funnelEvent.findFirst({
    where: { userId: userId, step: 'account_created', source: 'mentory_registration' },
    select: { id: true }
  }).catch(() => null);
  if (intent) try {
    const student = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
    const managers = await prisma.mentoryRoleGrant.findMany({
      where: { role: { in: ['mentory_enrollment_manager', 'mentory_admin'] } },
      select: { user: { select: { email: true } } }
    });
    const { sendEmail } = await import('@/lib/email');
    const destinations = Array.from(new Set(managers.map(m => m.user.email).filter((email): email is string => Boolean(email))));
    await Promise.allSettled(destinations.map(to => sendEmail({
      to,
      subject: 'Pediatron — novo cadastro verificado',
      text: `Novo cadastro verificado: ${student?.name || 'Aluno'} (${student?.email || 'sem e-mail'}). Consulte a fila em https://www.pediatron.com.br/mentory/admin/alunos. A contratação é consultiva; não ative sem confirmação do pagamento.`
    })));
  } catch { auditAuthEvent("verification_email_pending", { userId }); }
  auditAuthEvent("email_verified", { userId: userId });
  return { ok: true as const, mentory: Boolean(intent) };
}

export async function requestPasswordReset(emailInput: string) {
  const email = normalizeEmail(emailInput);
  auditAuthEvent("password_reset_requested", { email });
  const user = await prisma.user.findUnique({ where: { email }, include: { passwordCredential: true } });

  if (!user?.passwordCredential || !user.email) {
    return { ok: true as const };
  }

  const rawToken = createRawToken();
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`;
    await tx.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(rawToken), expiresAt: addMinutes(new Date(), PASSWORD_RESET_TTL_MINUTES) }
    });
  });

  const resetUrl = buildUrl("/reset-password", rawToken);
  await sendEmail({
    to: user.email,
    subject: "Redefina sua senha do Pediatron",
    text: `Acesse este link para redefinir sua senha no Pediatron: ${resetUrl}`,
    html: `<p>Acesse este link para redefinir sua senha no Pediatron:</p><p><a href="${resetUrl}">Redefinir senha</a></p>`
  });

  return { ok: true as const };
}

export async function resetPassword(input: { token: string; password: string }) {
  const tokenHash = hashToken(input.token);
  const initial = await prisma.passwordResetToken.findUnique({
    where: { tokenHash }, select: { userId: true, usedAt: true, expiresAt: true }
  });
  if (!initial || initial.usedAt || initial.expiresAt <= new Date()) {
    return { ok: false as const, code: "INVALID_TOKEN" as const };
  }
  const passwordHash = await hashPassword(input.password);
  // One winner, even with two different links for the same account. Roll back
  // token consumption if credential/session persistence fails.
  const user = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${initial.userId}))`;
    const now = new Date();
    const consumed = await tx.passwordResetToken.updateMany({
      where: { tokenHash, userId: initial.userId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now }
    });
    if (consumed.count !== 1) return null;
    const user = await tx.user.findUnique({ where: { id: initial.userId }, select: { id: true, email: true } });
    if (!user) throw new Error("Account unavailable.");
    await tx.passwordCredential.upsert({
      where: { userId: user.id },
      create: { userId: user.id, passwordHash }, update: { passwordHash }
    });
    await tx.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } });
    await tx.userSession.updateMany({
      where: { userId: user.id, status: "ACTIVE", revokedAt: null },
      data: { status: "REVOKED", revokedAt: now, revokeReason: "password_reset" }
    });
    return user;
  });
  if (!user) return { ok: false as const, code: "INVALID_TOKEN" as const };
  await auditSecurityEvent({ userId: user.id, type: "SESSION_REVOKED", severity: "warning", metadata: { reason: "password_reset", scope: "all" } });
  auditAuthEvent("password_reset_completed", { userId: user.id });
  if (user.email) await sendEmail({
    to: user.email, subject: "Sua senha da Pediatron foi alterada",
    text: "Sua senha foi redefinida. Entre novamente na Pediatron. Se você não solicitou a alteração, procure o suporte."
  }).catch(() => null);
  return { ok: true as const };
}

export async function resendVerificationEmail(emailInput: string) {
  const email = normalizeEmail(emailInput);
  const user = await prisma.user.findUnique({
    where: { email },
    include: { passwordCredential: true }
  });

  if (!user?.passwordCredential || !user.email || user.emailVerified) {
    return { ok: true as const, status: "noop" as const };
  }

  const token = createRawToken();
  const issued = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`;
    const current = await tx.user.findUnique({ where: { id: user.id }, select: { email: true, emailVerified: true } });
    if (!current || current.email !== user.email || current.emailVerified) return false;
    const now = new Date();
    await tx.emailVerificationToken.updateMany({
      where: { userId: user.id, usedAt: null }, data: { usedAt: now }
    });
    await tx.emailVerificationToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: addMinutes(now, EMAIL_VERIFICATION_TTL_MINUTES) }
    });
    return true;
  });
  if (!issued) return { ok: true as const, status: "noop" as const };
  await sendVerificationEmail(user.email, token);
  auditAuthEvent("verification_resent", { userId: user.id });
  return { ok: true as const, status: "sent" as const };
}


