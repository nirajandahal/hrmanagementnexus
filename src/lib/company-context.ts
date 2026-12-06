import { cache } from "react";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";

export const ACTIVE_ORG_COOKIE = "nexus_active_org_id";

/**
 * Memoized per-request organization resolver.
 * Eliminates duplicate DB round-trips across layout.tsx, page queries, and reminders.
 */
export const resolveActiveOrganizationId = cache(async (actor: SessionActor): Promise<string> => {
  if (actor.role === Role.SUPER_ADMIN) {
    const cookieStore = cookies();
    const selectedId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value;
    if (selectedId) {
      if (selectedId === actor.organizationId) {
        return selectedId;
      }
      const exists = await prisma.organization.findUnique({
        where: { id: selectedId },
        select: { id: true },
      });
      if (exists) return exists.id;
    }
  }

  if (actor.organizationId) {
    return actor.organizationId;
  }

  const primary = await prisma.organization.findFirst({
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    select: { id: true },
  });

  if (!primary) {
    throw new Error("No organization configured.");
  }

  return primary.id;
});
