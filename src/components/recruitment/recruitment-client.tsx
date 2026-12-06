"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CandidateStage, ContractCategory, ManpowerStatus, VacancyStatus } from "@prisma/client";
import { BriefcaseBusiness, Check, Plus, UserPlus, X } from "lucide-react";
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
  advanceCandidateStageAction,
  createJobVacancyAction,
  createManpowerRequestAction,
  onboardCandidateAsEmployeeAction,
  reviewManpowerRequestAction,
  submitCandidateAction,
} from "@/modules/recruitment/actions";

interface RecruitmentClientProps {
  departments: Array<{ id: string; name: string }>;
  manpowerRequests: Array<{
    id: string;
    designationTitle: string;
    headcount: number;
    employmentCategory: ContractCategory;
    justification: string;
    status: ManpowerStatus;
    departmentName: string;
    requestedByName: string;
  }>;
  vacancies: Array<{
    id: string;
    title: string;
    code: string;
    departmentName: string;
    employmentCategory: ContractCategory;
    probationMonths: number;
    noticePeriodDays: number;
    workingHoursDesc: string;
    status: VacancyStatus;
    applications: Array<{
      id: string;
      fullName: string;
      email: string;
      phone: string | null;
      stage: CandidateStage;
      evaluationScore: number | null;
      convertedEmployeeId: string | null;
    }>;
  }>;
  canApproveHr: boolean;
}

export function RecruitmentClient({
  departments,
  manpowerRequests,
  vacancies,
  canApproveHr,
}: RecruitmentClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Manpower form
  const [mpDept, setMpDept] = useState(departments[0]?.id ?? "");
  const [mpTitle, setMpTitle] = useState("");
  const [mpCount, setMpCount] = useState("1");
  const [mpCat, setMpCat] = useState<ContractCategory>(ContractCategory.PERMANENT);
  const [mpReason, setMpReason] = useState("");

  // Vacancy form
  const [vDept, setVDept] = useState(departments[0]?.id ?? "");
  const [vTitle, setVTitle] = useState("");
  const [vCode, setVCode] = useState("");
  const [vProbation, setVProbation] = useState("6");
  const [vNotice, setVNotice] = useState("30");
  const [vDesc, setVDesc] = useState("");

  // Candidate form
  const [candVacancy, setCandVacancy] = useState(vacancies[0]?.id ?? "");
  const [candName, setCandName] = useState("");
  const [candEmail, setCandEmail] = useState("");
  const [candPhone, setCandPhone] = useState("");

  function handleCreateManpower(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createManpowerRequestAction({
        departmentId: mpDept,
        designationTitle: mpTitle,
        headcount: Number(mpCount),
        employmentCategory: mpCat,
        justification: mpReason,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setMpTitle("");
      setMpReason("");
      setFeedback({ ok: true, text: "Manpower requisition submitted." });
      router.refresh();
    });
  }

  function handleCreateVacancy(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createJobVacancyAction({
        departmentId: vDept,
        title: vTitle,
        code: vCode,
        employmentCategory: ContractCategory.PERMANENT,
        description: vDesc,
        workingHoursDesc: "48 hours/week (8 hrs/day, 30-min break after 5 hrs)",
        probationMonths: Number(vProbation),
        noticePeriodDays: Number(vNotice),
        salaryMinMajor: 60000,
        salaryMaxMajor: 100000,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setVTitle("");
      setVCode("");
      setVDesc("");
      setFeedback({ ok: true, text: "Vacancy created with Nepal statutory employment terms." });
      router.refresh();
    });
  }

  function handleAddCandidate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await submitCandidateAction({
        vacancyId: candVacancy,
        fullName: candName,
        email: candEmail,
        phone: candPhone,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setCandName("");
      setCandEmail("");
      setCandPhone("");
      setFeedback({ ok: true, text: "Candidate added to pipeline." });
      router.refresh();
    });
  }

  function handleStageChange(applicationId: string, stage: CandidateStage) {
    setFeedback(null);
    startTransition(async () => {
      const res = await advanceCandidateStageAction({ applicationId, stage });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      router.refresh();
    });
  }

  function handleOnboard(applicationId: string) {
    const code = `EMP-${Math.floor(100 + Math.random() * 900)}`;
    setFeedback(null);
    startTransition(async () => {
      const res = await onboardCandidateAsEmployeeAction(applicationId, code);
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message || "Candidate onboarded as active employee!" });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Recruitment & Onboarding
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manpower requisitions, Nepal-compliant employment terms (probation, notice, working hours), and applicant pipeline.
        </p>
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

      <Tabs defaultValue="pipeline">
        <TabsList>
          <TabsTrigger value="pipeline">Vacancies & Applicant Pipeline ({vacancies.length})</TabsTrigger>
          <TabsTrigger value="manpower">Manpower Requisitions ({manpowerRequests.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="space-y-6">
          {canApproveHr && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-base">Publish Vacancy (Nepal Legal Terms)</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateVacancy} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        required
                        placeholder="Job Title"
                        value={vTitle}
                        onChange={(e) => setVTitle(e.target.value)}
                      />
                      <Input
                        required
                        placeholder="Code (e.g. JOB-2026-04)"
                        value={vCode}
                        onChange={(e) => setVCode(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Select value={vDept} onValueChange={setVDept}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {departments.map((d) => (
                            <SelectItem key={d.id} value={d.id}>
                              {d.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        min={0}
                        max={12}
                        placeholder="Probation (mos)"
                        value={vProbation}
                        onChange={(e) => setVProbation(e.target.value)}
                      />
                      <Input
                        type="number"
                        min={0}
                        max={90}
                        placeholder="Notice (days)"
                        value={vNotice}
                        onChange={(e) => setVNotice(e.target.value)}
                      />
                    </div>
                    <Textarea
                      required
                      placeholder="Job description, working hours, and contract terms..."
                      value={vDesc}
                      onChange={(e) => setVDesc(e.target.value)}
                    />
                    <Button type="submit" disabled={isPending}>
                      <BriefcaseBusiness className="h-4 w-4" />
                      Create Vacancy
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-base">Add Candidate Application</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleAddCandidate} className="space-y-3">
                    <Select value={candVacancy} onValueChange={setCandVacancy}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select Vacancy" />
                      </SelectTrigger>
                      <SelectContent>
                        {vacancies.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.title} ({v.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      required
                      placeholder="Candidate Full Name"
                      value={candName}
                      onChange={(e) => setCandName(e.target.value)}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        type="email"
                        required
                        placeholder="Email"
                        value={candEmail}
                        onChange={(e) => setCandEmail(e.target.value)}
                      />
                      <Input
                        placeholder="Phone"
                        value={candPhone}
                        onChange={(e) => setCandPhone(e.target.value)}
                      />
                    </div>
                    <Button type="submit" disabled={isPending || !candVacancy}>
                      <Plus className="h-4 w-4" />
                      Add Applicant
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="space-y-4">
            {vacancies.map((v) => (
              <Card key={v.id} className="border-slate-200">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">
                        {v.title}{" "}
                        <span className="font-mono text-xs text-slate-400">({v.code})</span>
                      </CardTitle>
                      <CardDescription>
                        {v.departmentName} · {v.employmentCategory} · Probation: {v.probationMonths}m
                        · Notice: {v.noticePeriodDays}d · {v.workingHoursDesc}
                      </CardDescription>
                    </div>
                    <Badge variant={v.status === VacancyStatus.OPEN ? "success" : "secondary"}>
                      {v.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {v.applications.length === 0 ? (
                    <p className="text-xs text-slate-500">No applications received yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {v.applications.map((app) => (
                        <div
                          key={app.id}
                          className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{app.fullName}</p>
                            <p className="text-xs text-slate-500">
                              {app.email} {app.phone ? `· ${app.phone}` : ""}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Select
                              value={app.stage}
                              onValueChange={(val) =>
                                handleStageChange(app.id, val as CandidateStage)
                              }
                            >
                              <SelectTrigger className="h-8 w-44 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.values(CandidateStage).map((st) => (
                                  <SelectItem key={st} value={st}>
                                    {st.replaceAll("_", " ")}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>

                            {canApproveHr &&
                              !app.convertedEmployeeId &&
                              (app.stage === CandidateStage.SELECTED ||
                                app.stage === CandidateStage.OFFER_SENT ||
                                app.stage === CandidateStage.AGREEMENT_SIGNED) && (
                                <Button
                                  size="sm"
                                  disabled={isPending}
                                  onClick={() => handleOnboard(app.id)}
                                >
                                  <UserPlus className="h-3.5 w-3.5" />
                                  Onboard Employee
                                </Button>
                              )}

                            {app.convertedEmployeeId && (
                              <Badge variant="success">Hired & Active</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="manpower" className="space-y-6">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Submit Manpower Requisition</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateManpower} className="grid gap-3 sm:grid-cols-4">
                <Select value={mpDept} onValueChange={setMpDept}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  required
                  placeholder="Role Title"
                  value={mpTitle}
                  onChange={(e) => setMpTitle(e.target.value)}
                />
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={mpCount}
                  onChange={(e) => setMpCount(e.target.value)}
                />
                <Select value={mpCat} onValueChange={(v) => setMpCat(v as ContractCategory)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(ContractCategory).map((c) => (
                      <SelectItem key={c} value={c}>
                        {c.replaceAll("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="sm:col-span-3">
                  <Input
                    required
                    placeholder="Business justification for headcount..."
                    value={mpReason}
                    onChange={(e) => setMpReason(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={isPending}>
                  Submit Request
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {manpowerRequests.map((mp) => (
              <Card key={mp.id} className="border-slate-200">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {mp.designationTitle} (x{mp.headcount}) · {mp.departmentName}
                    </p>
                    <p className="text-xs text-slate-500">
                      Requested by {mp.requestedByName} · {mp.employmentCategory} · {mp.justification}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        mp.status === ManpowerStatus.APPROVED
                          ? "success"
                          : mp.status === ManpowerStatus.REJECTED
                          ? "destructive"
                          : "warning"
                      }
                    >
                      {mp.status.replaceAll("_", " ")}
                    </Badge>
                    {(mp.status === ManpowerStatus.PENDING_DEPT_HEAD ||
                      (mp.status === ManpowerStatus.PENDING_HR && canApproveHr)) && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            startTransition(async () => {
                              await reviewManpowerRequestAction(mp.id, "APPROVE");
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
                              await reviewManpowerRequestAction(mp.id, "REJECT");
                              router.refresh();
                            })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
