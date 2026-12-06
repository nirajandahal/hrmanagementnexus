import { NextRequest, NextResponse } from "next/server";
import { DocumentCategory, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, AuthError, ForbiddenError } from "@/modules/auth/rbac";
import { getStorageProvider, validateUploadFile } from "@/modules/documents/storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);

    const formData = await req.formData();
    const file = formData.get("file");
    const employeeId = String(formData.get("employeeId") || "").trim();
    const title = String(formData.get("title") || "").trim();
    const categoryRaw = String(formData.get("category") || "OTHER").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    if (!employeeId) {
      return NextResponse.json({ error: "Target employeeId is required." }, { status: 400 });
    }

    validateUploadFile(file);

    const employee = await prisma.employeeProfile.findUnique({
      where: { id: employeeId },
      select: { id: true, employeeCode: true },
    });

    if (!employee) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    const validCategories = new Set<string>(Object.values(DocumentCategory));
    const category = (validCategories.has(categoryRaw) ? categoryRaw : "OTHER") as DocumentCategory;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const storage = getStorageProvider();
    const stored = await storage.putObject({
      buffer,
      originalName: file.name,
      mimeType: file.type,
      employeeCode: employee.employeeCode,
    });

    const document = await prisma.document.create({
      data: {
        employeeId: employee.id,
        title: title || file.name,
        category,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        storageDriver: stored.storageDriver,
        storageKey: stored.storageKey,
        uploadedById: actor.userId,
      },
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError || error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    const message = error instanceof Error ? error.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
