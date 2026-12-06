"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HrRequestStatus, HrRequestType } from "@prisma/client";
import {
  Check,
  Download,
  FileText,
  Megaphone,
  Pin,
  Plus,
  Printer,
  Receipt,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { formatDisplayDate } from "@/lib/date";
import {
  publishNoticeAction,
  reviewHrRequestAction,
  submitHrRequestAction,
} from "@/modules/ess/actions";

interface EssClientProps {
  currentYear: number;
  currency: string;
  employeeId: string | null;
  ssfNumber: string | null;
  panNumber: string | null;
  annualSummary: {
    grossMinor: number;
    taxMinor: number;
    empSsfMinor: number;
    erSsfMinor: number;
    netMinor: number;
  };
  payslips: Array<{
    id: string;
    year: number;
    month: number;
    basicSalaryMinor: number;
    allowancesMinor: number;
    overtimePayMinor: number;
    grossSalaryMinor: number;
    employeePfMinor: number;
    employeeSstMinor: number;
    employeeSsfMinor: number;
    employerPfMinor: number;
    employerGratuityMinor: number;
    employerInsuranceMinor: number;
    employerSsfMinor: number;
    incomeTaxMinor: number;
    netSalaryMinor: number;
    runStatus: string;
  }>;
  notices: Array<{
    id: string;
    title: string;
    content: string;
    category: string;
    isPinned: boolean;
    publisherName: string;
    createdAtIso: string;
  }>;
  myRequests: Array<{
    id: string;
    type: HrRequestType;
    subject: string;
    details: string;
    requestedAmountMinor: number | null;
    status: HrRequestStatus;
    reviewComment: string | null;
    createdAtIso: string;
  }>;
  teamRequests: Array<{
    id: string;
    employeeName: string;
    employeeCode: string;
    type: HrRequestType;
    subject: string;
    details: string;
    requestedAmountMinor: number | null;
    status: HrRequestStatus;
  }>;
  documents: Array<{ id: string; title: string; fileName: string; category: string }>;
  canPublishNotices: boolean;
  canReviewHrRequests: boolean;
}

export function EssClient({
  currentYear,
  currency,
  employeeId,
  ssfNumber,
  panNumber,
  annualSummary,
  payslips,
  notices,
  myRequests,
  teamRequests,
  documents,
  canPublishNotices,
  canReviewHrRequests,
}: EssClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // HR Request form
  const [reqType, setReqType] = useState<HrRequestType>(HrRequestType.EMPLOYMENT_LETTER);
  const [reqSubject, setReqSubject] = useState("");
  const [reqDetails, setReqDetails] = useState("");
  const [reqAmount, setReqAmount] = useState("");

  // Notice form
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeContent, setNoticeContent] = useState("");

  function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await submitHrRequestAction({
        type: reqType,
        subject: reqSubject,
        details: reqDetails,
        requestedAmountMajor: reqAmount ? Number(reqAmount) : undefined,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setReqSubject("");
      setReqDetails("");
      setReqAmount("");
      setFeedback({ ok: true, text: "HR request submitted." });
      router.refresh();
    });
  }

  function handlePublishNotice(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await publishNoticeAction({
        title: noticeTitle,
        content: noticeContent,
        category: "ANNOUNCEMENT",
        isPinned: true,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setNoticeTitle("");
      setNoticeContent("");
      setFeedback({ ok: true, text: "Announcement published." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Employee Self-Service (ESS)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Access your monthly payslips, annual TDS tax summary, SSF 31% contributions, HR requests, and company notices.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {employeeId && (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/employees/${employeeId}`}>My Profile</Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/print/employment-letter/${employeeId}`}>
                  <Printer className="h-3.5 w-3.5" />
                  Employment Agreement
                </Link>
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link href="/attendance">My Attendance</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/leaves">My Leave</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/performance">My Performance</Link>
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

      {/* Annual Tax & SSF Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">YTD Gross Earnings ({currentYear})</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatCurrencyMinor(annualSummary.grossMinor, currency)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">YTD Tax Deducted (PAN: {panNumber || "N/A"})</p>
            <p className="mt-1 text-xl font-bold text-amber-700">
              {formatCurrencyMinor(annualSummary.taxMinor, currency)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">YTD SSF (SSF ID: {ssfNumber || "N/A"})</p>
            <p className="mt-1 text-xl font-bold text-blue-700">
              {formatCurrencyMinor(annualSummary.empSsfMinor + annualSummary.erSsfMinor, currency)}
            </p>
            <p className="text-[11px] text-slate-400">
              Emp: {formatCurrencyMinor(annualSummary.empSsfMinor, currency)} · Er:{" "}
              {formatCurrencyMinor(annualSummary.erSsfMinor, currency)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">YTD Net Disbursed</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {formatCurrencyMinor(annualSummary.netMinor, currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="payslips">
        <TabsList>
          <TabsTrigger value="payslips">My Payslips ({payslips.length})</TabsTrigger>
          <TabsTrigger value="ssf">My SSF & Tax</TabsTrigger>
          <TabsTrigger value="requests">My HR Requests ({myRequests.length})</TabsTrigger>
          <TabsTrigger value="notices">Company Notices ({notices.length})</TabsTrigger>
          <TabsTrigger value="documents">My Documents ({documents.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="payslips">
          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period</TableHead>
                  <TableHead>Basic</TableHead>
                  <TableHead>Allowances + OT</TableHead>
                  <TableHead>Gross</TableHead>
                  <TableHead>Emp SSF (11%)</TableHead>
                  <TableHead>TDS Tax</TableHead>
                  <TableHead className="text-right">Net Pay</TableHead>
                  <TableHead className="text-right">Print / PDF</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslips.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-slate-500">
                      No monthly payslips published yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  payslips.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <Receipt className="h-4 w-4 text-blue-600" />
                          {p.year}-{String(p.month).padStart(2, "0")}
                          <Badge variant="secondary">{p.runStatus}</Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatCurrencyMinor(p.basicSalaryMinor, currency)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatCurrencyMinor(p.allowancesMinor + p.overtimePayMinor, currency)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {formatCurrencyMinor(p.grossSalaryMinor, currency)}
                      </TableCell>
                      <TableCell className="text-xs text-blue-700">
                        {formatCurrencyMinor(p.employeeSsfMinor, currency)}
                      </TableCell>
                      <TableCell className="text-xs text-amber-700">
                        {formatCurrencyMinor(p.incomeTaxMinor, currency)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-700">
                        {formatCurrencyMinor(p.netSalaryMinor, currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/print/payslip/${p.id}`}>
                            <Printer className="h-3.5 w-3.5" />
                            PDF
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="ssf">
          <Card className="border-slate-200 overflow-hidden">
            <CardHeader>
              <CardTitle className="text-base">Social Security Fund (31%) Contribution Ledger</CardTitle>
              <CardDescription>
                Employee 11% (10% PF + 1% SST) & Employer 20% (10% PF + 8.33% Gratuity + 1.67% Insurance).
              </CardDescription>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead>Emp PF (10%)</TableHead>
                  <TableHead>Emp SST (1%)</TableHead>
                  <TableHead>Er PF (10%)</TableHead>
                  <TableHead>Er Gratuity (8.33%)</TableHead>
                  <TableHead>Er Insurance (1.67%)</TableHead>
                  <TableHead className="text-right">Total (31%)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslips.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      {p.year}-{String(p.month).padStart(2, "0")}
                    </TableCell>
                    <TableCell className="text-xs">{formatCurrencyMinor(p.employeePfMinor, currency)}</TableCell>
                    <TableCell className="text-xs">{formatCurrencyMinor(p.employeeSstMinor, currency)}</TableCell>
                    <TableCell className="text-xs">{formatCurrencyMinor(p.employerPfMinor, currency)}</TableCell>
                    <TableCell className="text-xs">{formatCurrencyMinor(p.employerGratuityMinor, currency)}</TableCell>
                    <TableCell className="text-xs">{formatCurrencyMinor(p.employerInsuranceMinor, currency)}</TableCell>
                    <TableCell className="text-right font-semibold text-blue-700">
                      {formatCurrencyMinor(p.employeeSsfMinor + p.employerSsfMinor, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="requests" className="space-y-6">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Submit HR Request</CardTitle>
              <CardDescription>
                Request salary certificates, employment letters, salary advances, loans, or IT assets.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitRequest} className="grid gap-3 sm:grid-cols-3">
                <Select value={reqType} onValueChange={(v) => setReqType(v as HrRequestType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(HrRequestType).map((t) => (
                      <SelectItem key={t} value={t}>
                        {t.replaceAll("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  required
                  placeholder="Subject"
                  value={reqSubject}
                  onChange={(e) => setReqSubject(e.target.value)}
                />
                <Input
                  type="number"
                  min={0}
                  placeholder="Amount (optional)"
                  value={reqAmount}
                  onChange={(e) => setReqAmount(e.target.value)}
                />
                <div className="sm:col-span-3">
                  <Textarea
                    required
                    placeholder="Request details..."
                    value={reqDetails}
                    onChange={(e) => setReqDetails(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" disabled={isPending}>
                    <Plus className="h-4 w-4" />
                    Submit HR Request
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {myRequests.map((r) => (
              <Card key={r.id} className="border-slate-200">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {r.subject}{" "}
                      <span className="text-xs font-normal text-slate-400">
                        · {r.type.replaceAll("_", " ")}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.details} · {formatDisplayDate(r.createdAtIso)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      r.status === HrRequestStatus.HR_APPROVED
                        ? "success"
                        : r.status === HrRequestStatus.REJECTED
                        ? "destructive"
                        : "warning"
                    }
                  >
                    {r.status.replaceAll("_", " ")}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>

          {canReviewHrRequests && teamRequests.length > 0 && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Team HR Request Approvals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {teamRequests.map((tr) => (
                  <div
                    key={tr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {tr.employeeName} ({tr.employeeCode}) — {tr.subject}
                      </p>
                      <p className="text-xs text-slate-500">{tr.details}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{tr.status.replaceAll("_", " ")}</Badge>
                      {(tr.status === HrRequestStatus.PENDING ||
                        tr.status === HrRequestStatus.MANAGER_APPROVED) && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              startTransition(async () => {
                                await reviewHrRequestAction(tr.id, "APPROVE");
                                router.refresh();
                              })
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              startTransition(async () => {
                                await reviewHrRequestAction(tr.id, "REJECT");
                                router.refresh();
                              })
                            }
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="notices" className="space-y-4">
          {canPublishNotices && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Publish Company Notice</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePublishNotice} className="space-y-3">
                  <Input
                    required
                    placeholder="Notice Title"
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                  />
                  <Textarea
                    required
                    placeholder="Announcement details..."
                    value={noticeContent}
                    onChange={(e) => setNoticeContent(e.target.value)}
                  />
                  <Button type="submit" disabled={isPending}>
                    <Megaphone className="h-4 w-4" />
                    Publish Notice
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {notices.map((n) => (
              <Card key={n.id} className="border-slate-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {n.isPinned && <Pin className="h-3.5 w-3.5 text-blue-600" />}
                      <p className="font-semibold text-slate-900">{n.title}</p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {formatDisplayDate(n.createdAtIso)} · {n.publisherName}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">{n.content}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <Card className="border-slate-200">
            <CardContent className="divide-y divide-slate-100 p-4">
              {documents.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No documents available.</p>
              ) : (
                documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-blue-600" />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{d.title}</p>
                        <p className="text-xs text-slate-500">
                          {d.fileName} · {d.category}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/api/documents/${d.id}/download`} target="_blank" rel="noreferrer">
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </a>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
