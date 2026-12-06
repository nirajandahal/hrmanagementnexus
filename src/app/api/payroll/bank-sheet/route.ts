import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, AuthError, ForbiddenError } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";
import { sanitizeCsvCell } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const orgId = await resolveActiveOrganizationId(actor);
    const runId = req.nextUrl.searchParams.get("runId");
    const kind = req.nextUrl.searchParams.get("kind") || "bank"; // bank | ssf

    if (!runId) {
      return NextResponse.json({ error: "runId is required." }, { status: 400 });
    }

    const run = await prisma.payrollRun.findFirst({
      where: { id: runId, organizationId: orgId },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
                employeeCode: true,
                fullName: true,
                panNumber: true,
                bankName: true,
                bankBranch: true,
                bankAccountNumber: true,
                ssfNumber: true,
              },
            },
          },
          orderBy: { employee: { employeeCode: "asc" } },
        },
      },
    });

    if (!run) {
      return NextResponse.json({ error: "Payroll run not found." }, { status: 404 });
    }

    const rows: string[] = [];

    if (kind === "ssf") {
      rows.push(
        [
          "Employee Code",
          "Full Name",
          "SSF ID",
          "Basic Salary",
          "Emp PF (10%)",
          "Emp SST (1%)",
          "Emp SSF Total (11%)",
          "Er PF (10%)",
          "Er Gratuity (8.33%)",
          "Er Insurance (1.67%)",
          "Er SSF Total (20%)",
          "Total SSF (31%)",
        ]
          .map(sanitizeCsvCell)
          .join(",")
      );

      for (const p of run.payslips) {
        rows.push(
          [
            p.employee.employeeCode,
            p.employee.fullName,
            p.employee.ssfNumber || "N/A",
            (p.basicSalaryMinor / 100).toFixed(2),
            (p.employeePfMinor / 100).toFixed(2),
            (p.employeeSstMinor / 100).toFixed(2),
            (p.employeeSsfMinor / 100).toFixed(2),
            (p.employerPfMinor / 100).toFixed(2),
            (p.employerGratuityMinor / 100).toFixed(2),
            (p.employerInsuranceMinor / 100).toFixed(2),
            (p.employerSsfMinor / 100).toFixed(2),
            ((p.employeeSsfMinor + p.employerSsfMinor) / 100).toFixed(2),
          ]
            .map(sanitizeCsvCell)
            .join(",")
        );
      }
    } else {
      rows.push(
        [
          "Employee Code",
          "Full Name",
          "PAN Number",
          "Bank Name",
          "Branch",
          "Account Number",
          "Net Payable Amount",
          "Period",
        ]
          .map(sanitizeCsvCell)
          .join(",")
      );

      for (const p of run.payslips) {
        rows.push(
          [
            p.employee.employeeCode,
            p.employee.fullName,
            p.employee.panNumber || "N/A",
            p.employee.bankName || "Pending",
            p.employee.bankBranch || "Main",
            p.employee.bankAccountNumber || "Pending",
            (p.netSalaryMinor / 100).toFixed(2),
            `${run.year}-${String(run.month).padStart(2, "0")}`,
          ]
            .map(sanitizeCsvCell)
            .join(",")
        );
      }
    }

    const filename =
      kind === "ssf"
        ? `ssf-ledger-${run.year}-${String(run.month).padStart(2, "0")}.csv`
        : `bank-payment-sheet-${run.year}-${String(run.month).padStart(2, "0")}.csv`;

    return new NextResponse(rows.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof AuthError || error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to export payroll sheet." }, { status: 500 });
  }
}
