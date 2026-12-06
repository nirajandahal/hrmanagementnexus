import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, canAccessDocument, AuthError, ForbiddenError } from "@/modules/auth/rbac";
import { getStorageProvider } from "@/modules/documents/storage";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const actor = await requireAuth();
    const doc = await prisma.document.findUnique({
      where: { id: context.params.id },
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    if (!canAccessDocument(actor, doc.employeeId)) {
      throw new ForbiddenError("You can only access your own documents.");
    }

    const storage = getStorageProvider(doc.storageDriver);
    const buffer = await storage.getObject(doc.storageKey);

    const inline = req.nextUrl.searchParams.get("inline") === "1";
    const safeFileName = doc.fileName.replace(/["\r\n]/g, "_");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeFileName}"`,
        "Content-Length": String(buffer.length),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AuthError || error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Unable to read document file." }, { status: 500 });
  }
}
