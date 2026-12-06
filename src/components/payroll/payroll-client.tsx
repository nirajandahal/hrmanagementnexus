"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalculationMethod, PayrollStatus, SalaryComponentType } from "@prisma/client";
import { Banknote, CheckCircle2, Download, Lock, Plus, Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrencyMinor } from "@/lib/utils";
import {
  advancePayrollStatusAction,
  createSalaryComponentAction,
  generatePayrollRunAction,
} from "@/modules/payroll/actions";

interface PayrollClientProps {
  currency: string;
  activeEmployeesCount: number;
  salaryComponents: Array<{
    id: string;
    name: string;
    code: string;
    type: SalaryComponentType;
    isTaxable: boolean;
    isSsfApplicable: boolean;
    isBasicComponent: boolean;
    isRecurring: boolean;
    calculationMethod: CalculationMethod;
    defaultValue: number;
  }>;
  payrollRuns: Array<{
    id: string;
    year: number;
    month: number;
    status: PayrollStatus;
    totalEmployees: number;
    totalGrossMinor: number;
    totalEmployeeSsfMinor: number;
    totalEmployerSsfMinor: number;
    totalTaxMinor: number;
    totalNetMinor: number;
    payslips: Array<{
      id: string;
      employeeCode: string;
      fullName: string;
      departmentName: string;
      presentDays: number;
      overtimeMinutes: number;
      basicSalaryMinor: number;
      allowancesMinor: number;
      overtimePayMinor: number;
      grossSalaryMinor: number;
      employeeSsfMinor: number;
      employerSsfMinor: number;
      incomeTaxMinor: number;
      netSalaryMinor: number;
    }>;
  }>;
}

export function PayrollClient({
  currency,
  activeEmployeesCount,
  salaryComponents,
  payrollRuns,
}: PayrollClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(
    `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`
  );
  const [selectedRunId, setSelectedRunId] = useState(payrollRuns[0]?.id ?? "");

  // Component form
  const [compName, setCompName] = useState("");
  const [compCode, setCompCode] = useState("");
  const [compType, setCompType] = useState<SalaryComponentType>(SalaryComponentType.EARNING);
  const [compMethod, setCompMethod] = useState<CalculationMethod>(CalculationMethod.PERCENT_OF_BASIC);
  const [compVal, setCompVal] = useState("10");

  const activeRun = payrollRuns.find((r) => r.id === selectedRunId) ?? payrollRuns[0] ?? null;

  function handleGeneratePayroll() {
    const [y, m] = selectedMonth.split("-").map(Number);
    setFeedback(null);
    startTransition(async () => {
      const res = await generatePayrollRunAction(y, m);
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setSelectedRunId(res.data.runId);
      setFeedback({ ok: true, text: res.message || "Payroll generated." });
      router.refresh();
    });
  }

  function handleAdvanceStatus(runId: string, nextStatus: PayrollStatus) {
    setFeedback(null);
    startTransition(async () => {
      const res = await advancePayrollStatusAction(runId, nextStatus);
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message || "Payroll status updated." });
      router.refresh();
    });
  }

  function handleAddComponent(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createSalaryComponentAction({
        name: compName,
        code: compCode,
        type: compType,
        isTaxable: true,
        isSsfApplicable: false,
        isBasicComponent: false,
        isRecurring: true,
        calculationMethod: compMethod,
        defaultValue: Number(compVal || 0),
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setCompName("");
      setCompCode("");
      setFeedback({ ok: true, text: "Salary component configured." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payroll, Nepal SSF & Income Tax
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Integrates Attendance, Approved Leaves, 1.5x Overtime, 31% SSF (11% Employee + 20% Employer), and progressive TDS.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-40"
          />
          <Button onClick={handleGeneratePayroll} disabled={isPending}>
            <Banknote className="h-4 w-4" />
            {isPending ? "Calculating..." : `Run Payroll (${activeEmployeesCount})`}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Tabs defaultValue="runs">
        <TabsList>
          <TabsTrigger value="runs">Monthly Payroll Runs ({payrollRuns.length})</TabsTrigger>
          <TabsTrigger value="components">
            Salary Components ({salaryComponents.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="runs" className="space-y-6">
          {payrollRuns.length === 0 ? (
            <Card className="border-slate-200">
              <CardContent className="py-12 text-center text-sm text-slate-500">
                No payroll runs generated yet. Select a month above and click <strong>Run Payroll</strong>.
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {payrollRuns.map((r) => (
                  <Button
                    key={r.id}
                    size="sm"
                    variant={activeRun?.id === r.id ? "default" : "outline"}
                    onClick={() => setSelectedRunId(r.id)}
                  >
                    {r.year}-{String(r.month).padStart(2, "0")} ({r.status.replace("_", " ")})
                  </Button>
                ))}
              </div>

              {activeRun && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="border-slate-200">
                      <CardContent className="p-4">
                        <p className="text-xs text-slate-500">Total Gross Payroll</p>
                        <p className="mt-1 text-xl font-bold text-slate-900">
                          {formatCurrencyMinor(activeRun.totalGrossMinor, currency)}
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="border-slate-200">
                      <CardContent className="p-4">
                        <p className="text-xs text-slate-500">Total SSF (Emp 11% + Er 20%)</p>
                        <p className="mt-1 text-xl font-bold text-blue-700">
                          {formatCurrencyMinor(
                            activeRun.totalEmployeeSsfMinor + activeRun.totalEmployerSsfMinor,
                            currency
                          )}
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="border-slate-200">
                      <CardContent className="p-4">
                        <p className="text-xs text-slate-500">Total Income Tax (TDS)</p>
                        <p className="mt-1 text-xl font-bold text-amber-700">
                          {formatCurrencyMinor(activeRun.totalTaxMinor, currency)}
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="border-slate-200">
                      <CardContent className="p-4">
                        <p className="text-xs text-slate-500">Net Bank Payable</p>
                        <p className="mt-1 text-xl font-bold text-emerald-700">
                          {formatCurrencyMinor(activeRun.totalNetMinor, currency)}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Workflow Controls + Bank/SSF Exports */}
                  <Card className="border-slate-200">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase text-slate-500">
                          Workflow Stage:
                        </span>
                        <Badge
                          variant={
                            activeRun.status === PayrollStatus.LOCKED
                              ? "success"
                              : activeRun.status === PayrollStatus.DRAFT
                              ? "warning"
                              : "default"
                          }
                        >
                          {activeRun.status.replaceAll("_", " ")}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {activeRun.status === PayrollStatus.DRAFT && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleAdvanceStatus(activeRun.id, PayrollStatus.HR_VERIFIED)
                            }
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            HR Verify
                          </Button>
                        )}
                        {activeRun.status === PayrollStatus.HR_VERIFIED && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleAdvanceStatus(activeRun.id, PayrollStatus.FINANCE_APPROVED)
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Finance Approve
                          </Button>
                        )}
                        {activeRun.status === PayrollStatus.FINANCE_APPROVED && (
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleAdvanceStatus(activeRun.id, PayrollStatus.LOCKED)}
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Finalize & Lock Payroll
                          </Button>
                        )}
                        <Button size="sm" variant="outline" asChild>
                          <a href={`/api/payroll/bank-sheet?runId=${activeRun.id}&kind=bank`}>
                            <Download className="h-3.5 w-3.5" />
                            Bank Payment Sheet (CSV)
                          </a>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <a href={`/api/payroll/bank-sheet?runId=${activeRun.id}&kind=ssf`}>
                            <Download className="h-3.5 w-3.5" />
                            SSF 31% Ledger (CSV)
                          </a>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-slate-200 overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Employee</TableHead>
                          <TableHead>Days / OT</TableHead>
                          <TableHead>Basic</TableHead>
                          <TableHead>Allowances + OT</TableHead>
                          <TableHead>Gross</TableHead>
                          <TableHead>Emp SSF (11%)</TableHead>
                          <TableHead>Er SSF (20%)</TableHead>
                          <TableHead>TDS Tax</TableHead>
                          <TableHead className="text-right">Net Pay</TableHead>
                          <TableHead className="text-right">Payslip</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {activeRun.payslips.map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>
                              <p className="font-medium text-slate-900">{p.fullName}</p>
                              <p className="text-xs text-slate-500">
                                {p.employeeCode} · {p.departmentName}
                              </p>
                            </TableCell>
                            <TableCell className="text-xs text-slate-600">
                              {p.presentDays}d / {(p.overtimeMinutes / 60).toFixed(1)}h OT
                            </TableCell>
                            <TableCell className="text-xs">
                              {formatCurrencyMinor(p.basicSalaryMinor, currency)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {formatCurrencyMinor(p.allowancesMinor + p.overtimePayMinor, currency)}
                            </TableCell>
                            <TableCell className="font-medium text-slate-900">
                              {formatCurrencyMinor(p.grossSalaryMinor, currency)}
                            </TableCell>
                            <TableCell className="text-xs text-blue-700">
                              {formatCurrencyMinor(p.employeeSsfMinor, currency)}
                            </TableCell>
                            <TableCell className="text-xs text-slate-600">
                              {formatCurrencyMinor(p.employerSsfMinor, currency)}
                            </TableCell>
                            <TableCell className="text-xs text-amber-700">
                              {formatCurrencyMinor(p.incomeTaxMinor, currency)}
                            </TableCell>
                            <TableCell className="text-right font-bold text-emerald-700">
                              {formatCurrencyMinor(p.netSalaryMinor, currency)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" variant="outline" asChild>
                                <a href={`/print/payslip/${p.id}`}>
                                  <Printer className="h-3.5 w-3.5" />
                                  PDF
                                </a>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                </>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="components" className="space-y-4">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Add Configurable Salary Component</CardTitle>
              <CardDescription>
                Supports separate taxability, SSF applicability, basic-salary rules, and calculation methods.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddComponent} className="grid gap-3 sm:grid-cols-5">
                <Input
                  required
                  placeholder="Name (e.g. Medical Allowance)"
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                />
                <Input
                  required
                  placeholder="Code (e.g. MED)"
                  value={compCode}
                  onChange={(e) => setCompCode(e.target.value)}
                />
                <Select
                  value={compType}
                  onValueChange={(v) => setCompType(v as SalaryComponentType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SalaryComponentType.EARNING}>Earning</SelectItem>
                    <SelectItem value={SalaryComponentType.DEDUCTION}>Deduction</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={compMethod}
                  onValueChange={(v) => setCompMethod(v as CalculationMethod)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={CalculationMethod.PERCENT_OF_BASIC}>% of Basic</SelectItem>
                    <SelectItem value={CalculationMethod.FIXED}>Fixed Amount</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={compVal}
                    onChange={(e) => setCompVal(e.target.value)}
                  />
                  <Button type="submit" disabled={isPending}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Component</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Method / Value</TableHead>
                  <TableHead>Taxable</TableHead>
                  <TableHead>SSF Base</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {salaryComponents.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{c.name}</p>
                      <p className="font-mono text-xs text-slate-500">{c.code}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.type === SalaryComponentType.EARNING ? "success" : "warning"}>
                        {c.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {c.calculationMethod === CalculationMethod.PERCENT_OF_BASIC
                        ? `${c.defaultValue}% of Basic`
                        : formatCurrencyMinor(c.defaultValue, currency)}
                    </TableCell>
                    <TableCell className="text-xs">{c.isTaxable ? "Yes" : "Exempt"}</TableCell>
                    <TableCell className="text-xs">{c.isSsfApplicable ? "Yes" : "No"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
