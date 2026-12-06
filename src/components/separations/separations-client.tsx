"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Role, SeparationStatus, SeparationType } from "@prisma/client";
import { CheckCircle2, FileCheck, Printer, ShieldAlert, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrencyMinor } from "@/lib/utils";
import { formatDisplayDate } from "@/lib/date";
import {
  advanceSeparationStageAction,
  submitSeparationRequestAction,
  updateSeparationClearanceAndSettlementAction,
} from "@/modules/separations/actions";

interface SeparationsClientProps {
  actorRole: Role;
  employees: Array<{ id: string; employeeCode: string; fullName: string; designation: string }>;
  separations: Array<{
    id: string;
    employeeName: string;
    employeeCode: string;
    departmentName: string;
    currency: string;
    separationType: SeparationType;
    reason: string;
    legalGroundsDocumentation: string | null;
    requestedLastWorkingDateIso: string;
    settlementDueDateIso: string | null;
    requiredNoticeDays: number;
    noticeServedDays: number;
    status: SeparationStatus;
    handoverCompleted: boolean;
    assetCleared: boolean;
    outstandingLoanMinor: number;
    unusedLeaveDays: number;
    unusedLeaveEncashmentMinor: number;
    finalSalaryMinor: number;
    gratuitySsfReconcileMinor: number;
    netSettlementMinor: number;
    experienceLetterIssued: boolean;
  }>;
}

export function SeparationsClient({
  actorRole,
  employees,
  separations,
}: SeparationsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [targetEmp, setTargetEmp] = useState("");
  const [sepType, setSepType] = useState<SeparationType>(SeparationType.VOLUNTARY_RESIGNATION);
  const [lastWorkingDate, setLastWorkingDate] = useState("");
  const [noticeDays, setNoticeDays] = useState("30");
  const [reason, setReason] = useState("");
  const [legalDocs, setLegalDocs] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await submitSeparationRequestAction({
        employeeId: actorRole === Role.SUPER_ADMIN && targetEmp ? targetEmp : undefined,
        separationType: sepType,
        requestedLastWorkingDate: lastWorkingDate,
        noticeServedDays: Number(noticeDays || 30),
        reason,
        legalGroundsDocumentation: legalDocs,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setReason("");
      setLegalDocs("");
      setFeedback({ ok: true, text: res.message || "Separation request submitted." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Employee Separation & Section 148 Settlement
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Legally compliant exit workflow: Department Review → HR Review → Management Approval → Clearance → 15-Day Final Settlement (Labour Act Sec. 148).
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <p className="font-semibold">Labour Act 2074 Compliance Guardrail</p>
          <p className="mt-0.5 text-amber-800">
            Unilateral or undocumented terminations are blocked. Terminations and retrenchments require documented legal grounds, HR & Management approval, handover/asset clearance, and full settlement within 15 days of separation.
          </p>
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

      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="text-base">
            {actorRole === Role.SUPER_ADMIN ? "Initiate Resignation / Separation Case" : "Submit Voluntary Resignation"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-4">
            {actorRole === Role.SUPER_ADMIN && (
              <Select value={targetEmp} onValueChange={setTargetEmp}>
                <SelectTrigger>
                  <SelectValue placeholder="Self (or pick employee)" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.fullName} ({e.employeeCode})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select
              value={sepType}
              onValueChange={(v) => setSepType(v as SeparationType)}
              disabled={actorRole !== Role.SUPER_ADMIN}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SeparationType.VOLUNTARY_RESIGNATION}>
                  Voluntary Resignation
                </SelectItem>
                {actorRole === Role.SUPER_ADMIN && (
                  <>
                    <SelectItem value={SeparationType.TERMINATION}>Termination</SelectItem>
                    <SelectItem value={SeparationType.RETRENCHMENT}>Retrenchment</SelectItem>
                    <SelectItem value={SeparationType.RETIREMENT}>Retirement</SelectItem>
                    <SelectItem value={SeparationType.CONTRACT_EXPIRY}>Contract Expiry</SelectItem>
                    <SelectItem value={SeparationType.DEATH}>Death of Employee</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>

            <Input
              type="date"
              required
              value={lastWorkingDate}
              onChange={(e) => setLastWorkingDate(e.target.value)}
            />
            <Input
              type="number"
              min={0}
              max={180}
              placeholder="Notice Served (days)"
              value={noticeDays}
              onChange={(e) => setNoticeDays(e.target.value)}
            />
            <div className="sm:col-span-4">
              <Textarea
                required
                placeholder="Reason for resignation / separation..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            {(sepType === SeparationType.TERMINATION ||
              sepType === SeparationType.RETRENCHMENT) && (
              <div className="sm:col-span-4">
                <Label className="text-rose-700">
                  Mandatory Legal Grounds & Inquiry Documentation (Labour Act Compliance) *
                </Label>
                <Textarea
                  required
                  className="mt-1"
                  placeholder="Document statutory section, disciplinary inquiry record, or retrenchment notice details..."
                  value={legalDocs}
                  onChange={(e) => setLegalDocs(e.target.value)}
                />
              </div>
            )}
            <div className="sm:col-span-4">
              <Button type="submit" disabled={isPending}>
                <UserMinus className="h-4 w-4" />
                Submit Separation Case
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {separations.map((s) => (
          <Card key={s.id} className="border-slate-200">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {s.employeeName} ({s.employeeCode}) ·{" "}
                    <span className="text-sm font-normal text-slate-500">
                      {s.separationType.replaceAll("_", " ")}
                    </span>
                  </CardTitle>
                  <CardDescription>
                    {s.departmentName} · Last Day: {formatDisplayDate(s.requestedLastWorkingDateIso)}
                    {s.settlementDueDateIso &&
                      ` · Section 148 Settlement Due: ${formatDisplayDate(s.settlementDueDateIso)}`}
                  </CardDescription>
                </div>
                <Badge variant={s.status === SeparationStatus.SETTLED ? "success" : "warning"}>
                  {s.status.replaceAll("_", " ")}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-slate-600">
                <strong>Reason:</strong> {s.reason}
              </p>
              {s.legalGroundsDocumentation && (
                <p className="rounded bg-slate-50 p-2 text-slate-700">
                  <strong>Legal Documentation:</strong> {s.legalGroundsDocumentation}
                </p>
              )}

              <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-5">
                <div>
                  <p className="text-slate-400">Notice Served</p>
                  <p className="font-semibold">
                    {s.noticeServedDays} / {s.requiredNoticeDays} days
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Unused Leave Encashment</p>
                  <p className="font-semibold">
                    {formatCurrencyMinor(s.unusedLeaveEncashmentMinor, s.currency)} ({s.unusedLeaveDays}d)
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Final Salary</p>
                  <p className="font-semibold">
                    {formatCurrencyMinor(s.finalSalaryMinor, s.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Clearance</p>
                  <p className="font-semibold">
                    Handover: {s.handoverCompleted ? "Yes" : "Pending"} · Assets:{" "}
                    {s.assetCleared ? "Yes" : "Pending"}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Net Final Settlement</p>
                  <p className="font-bold text-emerald-700">
                    {formatCurrencyMinor(s.netSettlementMinor, s.currency)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {actorRole !== Role.EMPLOYEE && s.status === SeparationStatus.SUBMITTED && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await advanceSeparationStageAction(s.id, SeparationStatus.HR_REVIEW);
                        router.refresh();
                      })
                    }
                  >
                    Complete Dept Review → HR Review
                  </Button>
                )}

                {actorRole === Role.SUPER_ADMIN && s.status === SeparationStatus.HR_REVIEW && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await advanceSeparationStageAction(
                          s.id,
                          SeparationStatus.CLEARANCE_IN_PROGRESS
                        );
                        router.refresh();
                      })
                    }
                  >
                    HR & Mgmt Approve → Start Clearance
                  </Button>
                )}

                {actorRole === Role.SUPER_ADMIN &&
                  s.status === SeparationStatus.CLEARANCE_IN_PROGRESS && (
                    <Button
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await updateSeparationClearanceAndSettlementAction({
                            separationId: s.id,
                            handoverCompleted: true,
                            assetCleared: true,
                            outstandingLoanMajor: s.outstandingLoanMinor / 100,
                            unusedLeaveDays: s.unusedLeaveDays,
                            finalSalaryMajor: s.finalSalaryMinor / 100,
                            gratuitySsfReconcileMajor: s.gratuitySsfReconcileMinor / 100,
                            noticeDeductionMajor: 0,
                            issueExperienceLetter: true,
                            finalizeAndDeactivate: true,
                          });
                          router.refresh();
                        })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Clearance, Settle & Issue Experience Letter
                    </Button>
                  )}

                {s.experienceLetterIssued && (
                  <Badge variant="success">
                    <FileCheck className="mr-1 h-3 w-3" /> Experience Letter Issued
                  </Badge>
                )}

                <Button size="sm" variant="outline" asChild>
                  <a href={`/print/experience-letter/${s.id}`}>
                    <Printer className="h-3.5 w-3.5" />
                    Print Experience Letter
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
