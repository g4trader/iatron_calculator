"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { pageIdentity } from "@/lib/mentory/server";
import { prisma } from "@/lib/prisma";
import { userProfileHref, userDirectory } from "@/lib/mentory/admin-user-navigation";
import { isAccessProduct } from "@/lib/clinical-products";

async function requireAccessOperator(){const actor=await pageIdentity();if(!actor.admin)redirect("/mentory/admin");return {id:actor.id};}
async function requireScopedLicense(id:string,extend=false){const l=await prisma.license.findUnique({where:{id}});if(!l||!l.clinicalProduct||!isAccessProduct(l.clinicalProduct)||l.organizationId||l.subscriptionId)throw new AdminLicenseError("Licença fora do escopo clínico individual.","INVALID_SCOPE");if(extend&&(l.status!=="ACTIVE"||l.revokedAt))throw new AdminLicenseError("Reative explicitamente a licença antes de renovar.","INVALID_STATUS");return l;}
import {
  AdminLicenseError,
  createManualLicense,
  extendLicense,
  updateLicenseStatus,
  type AdminLicenseAction
} from "@/lib/admin-licenses";
import { CRITICAL_ADMIN_ACTIONS, stepUpPasswordFromForm, validateAdminStepUp } from "@/lib/admin-step-up";

const licenseStatusActions = ["suspend", "revoke", "reactivate", "convert_regular"] as const;
type LicenseStatusAction = (typeof licenseStatusActions)[number];

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : null;
}

function licensesRedirect(params: Record<string, string>, userId: string | null = null): never {
  if (userId) redirect(userProfileHref(userId, "acessos", params));
  redirect(userDirectory+"?"+new URLSearchParams(params));
}

function refreshAccess(userId: string | null) {
  revalidatePath(userDirectory);
  revalidatePath("/mentory/admin/acessos");
  if(userId) revalidatePath(userDirectory+"/"+encodeURIComponent(userId));
}

function handleLicenseActionError(error: unknown, userId: string | null = null): never {
  if (error instanceof AdminLicenseError) {
    licensesRedirect({ error: error.message }, userId);
  }
  if (error instanceof Error) {
    licensesRedirect({ error: error.message }, userId);
  }
  licensesRedirect({ error: "Erro operacional de licença." }, userId);
}

export async function createManualLicenseAction(formData: FormData) {
  const admin = await requireAccessOperator();
  let userId = getString(formData, "userId");
  try {
    const product=getString(formData,"clinicalProduct");if(!product||!isAccessProduct(product)||getString(formData,"organizationId"))throw new AdminLicenseError("Produto clínico inválido.","INVALID_PRODUCT");
    await validateAdminStepUp({ admin, action: CRITICAL_ADMIN_ACTIONS.licenseCreate, password: stepUpPasswordFromForm(formData), resourceType: "license" });
    const created = await createManualLicense({
      admin,
      clinicalProduct: getString(formData, "clinicalProduct"),
      userEmail: getString(formData, "userEmail"),
      userId: getString(formData, "userId"),
      organizationId: getString(formData, "organizationId"),
      origin: getString(formData, "origin"),
      preset: getString(formData, "preset"),
      reason: getString(formData, "reason"),
      note: getString(formData, "note")
    });
    userId=created.userId;
  } catch (error) {
    handleLicenseActionError(error,userId);
  }
  refreshAccess(userId);
  licensesRedirect({ message: "Licença manual criada com auditoria." },userId);
}

export async function extendLicenseAction(formData: FormData) {
  const admin = await requireAccessOperator();
  const licenseId = getString(formData, "licenseId") ?? "";
  let userId = getString(formData,"userId");

  try {
    const license=await requireScopedLicense(licenseId,true);
    if(userId&&userId!==license.userId)throw new AdminLicenseError("Licença não pertence a este cadastro.","INVALID_SCOPE");
    userId=license.userId;
    await validateAdminStepUp({ admin, action: CRITICAL_ADMIN_ACTIONS.licenseExtend, password: stepUpPasswordFromForm(formData), resourceType: "license", resourceId: licenseId });
    await extendLicense({
      admin,
      licenseId,
      preset: getString(formData, "preset"),
      reason: getString(formData, "reason"),
      note: getString(formData, "note")
    });
  } catch (error) {
    handleLicenseActionError(error,userId);
  }

  refreshAccess(userId);
  licensesRedirect({ message: "Validade da licença estendida." },userId);
}

export async function updateLicenseStatusAction(formData: FormData) {
  const admin = await requireAccessOperator();
  const action = getString(formData, "action");
  const licenseId = getString(formData, "licenseId") ?? "";
  let userId = getString(formData,"userId");

  if (!isLicenseStatusAction(action)) {
    licensesRedirect({ error: "Ação de licença inválida." },userId);
  }
  const safeAction = action;

  try {
    const license=await requireScopedLicense(licenseId);
    if(userId&&userId!==license.userId)throw new AdminLicenseError("Licença não pertence a este cadastro.","INVALID_SCOPE");
    userId=license.userId;
    await validateAdminStepUp({ admin, action: CRITICAL_ADMIN_ACTIONS.licenseStatus, password: stepUpPasswordFromForm(formData), resourceType: "license", resourceId: licenseId, metadata: { licenseAction: safeAction } });
    await updateLicenseStatus({
      admin,
      licenseId,
      action: safeAction,
      reason: getString(formData, "reason"),
      confirmation: getString(formData, "confirmation"),
      note: getString(formData, "note")
    });
  } catch (error) {
    handleLicenseActionError(error,userId);
  }

  refreshAccess(userId);
  licensesRedirect({ message: "Licença atualizada com auditoria." },userId);
}

function isLicenseStatusAction(action: string | null): action is LicenseStatusAction & Extract<AdminLicenseAction, "suspend" | "revoke" | "reactivate" | "convert_regular"> {
  return Boolean(action && licenseStatusActions.includes(action as LicenseStatusAction));
}

export async function confirmCommunityMembership(formData:FormData){const admin=await requireAccessOperator();const userId=getString(formData,"userId")||"";const state=getString(formData,"membership");if(!["included","removed"].includes(state||""))licensesRedirect({error:"Situação inválida."},userId);try{await validateAdminStepUp({admin,action:CRITICAL_ADMIN_ACTIONS.licenseStatus,password:stepUpPasswordFromForm(formData),resourceType:"community",resourceId:userId});const user=await prisma.user.findUnique({where:{id:userId},select:{id:true}});if(!user)throw new AdminLicenseError("Usuário não encontrado.","INVALID_USER");await prisma.mentoryAuditLog.create({data:{actorId:admin.id,action:"community.membership."+state,entityId:userId,metadata:{reason:getString(formData,"reason")||""}}});}catch(error){handleLicenseActionError(error,userId);}refreshAccess(userId);licensesRedirect({message:"Participação manual registrada."},userId);}

