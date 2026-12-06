"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { requireAuth } from "@/modules/auth/rbac";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

const updateOrgSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2, "Company name is required").max(120),
  currency: z.string().trim().length(3).toUpperCase(),
  timezone: z.string().trim().min(2).max(60),
});

export async function changePasswordAction(
  input: z.infer<typeof changePasswordSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    const data = changePasswordSchema.parse(input);

    const user = await prisma.user.findUnique({ where: { id: actor.userId } });
    if (!user || !user.passwordHash) {
      return { success: false, error: "Password authentication is not configured for this account." };
    }

    const matches = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!matches) {
      return { success: false, error: "Current password is incorrect." };
    }

    const nextHash = await bcrypt.hash(data.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    });

    return actionSuccess(undefined, "Password updated successfully.");
  } catch (error) {
    return actionError(error);
  }
}

export async function updateOrganizationAction(
  input: z.infer<typeof updateOrgSchema>
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const data = updateOrgSchema.parse(input);

    await prisma.organization.update({
      where: { id: data.id },
      data: {
        name: data.name,
        currency: data.currency,
        timezone: data.timezone,
      },
    });

    revalidatePath("/settings");
    revalidatePath("/dashboard");
    return actionSuccess(undefined, "Organization settings saved.");
  } catch (error) {
    return actionError(error);
  }
}
