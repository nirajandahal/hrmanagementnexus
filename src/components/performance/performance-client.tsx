"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AppraisalStage, GoalStatus, PerformanceCycleStatus } from "@prisma/client";
import { Award, Plus, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  assignGoalKpiAction,
  createPerformanceCycleAction,
  scoreGoalKpiAction,
  submitAppraisalStepAction,
} from "@/modules/performance/actions";

interface PerformanceClientProps {
  cycles: Array<{
    id: string;
    title: string;
    startDateIso: string;
    endDateIso: string;
    status: PerformanceCycleStatus;
  }>;
  employees: Array<{ id: string; fullName: string; employeeCode: string; designation: string }>;
  goals: Array<{
    id: string;
    title: string;
    description: string | null;
    weightagePercent: number;
    targetMetric: string | null;
    selfScore: number | null;
    managerScore: number | null;
    status: GoalStatus;
    cycleTitle: string;
    employeeName: string;
  }>;
  appraisals: Array<{
    id: string;
    cycleId: string;
    employeeId: string;
    employeeName: string;
    employeeCode: string;
    designation: string;
    cycleTitle: string;
    stage: AppraisalStage;
    selfRating: number | null;
    managerRating: number | null;
    finalRating: number | null;
    recommendedIncrementPercent: number | null;
    recommendedPromotionTitle: string | null;
    trainingRecommendations: string | null;
  }>;
  actorEmployeeId: string | null;
  canManageCycles: boolean;
  canReviewTeam: boolean;
}

export function PerformanceClient({
  cycles,
  employees,
  goals,
  appraisals,
  actorEmployeeId,
  canManageCycles,
  canReviewTeam,
}: PerformanceClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Cycle form
  const [cycleTitle, setCycleTitle] = useState("");
  const [cycleStart, setCycleStart] = useState("");
  const [cycleEnd, setCycleEnd] = useState("");

  // Goal form
  const [goalCycle, setGoalCycle] = useState(cycles[0]?.id ?? "");
  const [goalEmp, setGoalEmp] = useState(employees[0]?.id ?? "");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalMetric, setGoalMetric] = useState("");
  const [goalWeight, setGoalWeight] = useState("25");

  // Appraisal modal
  const [evalTarget, setEvalTarget] = useState<{
    cycleId: string;
    employeeId: string;
    employeeName: string;
    actionType: "SELF_EVALUATION" | "MANAGER_REVIEW" | "HR_REVIEW" | "MANAGEMENT_APPROVAL";
  } | null>(null);
  const [rating, setRating] = useState("4");
  const [comments, setComments] = useState("");
  const [incrementPct, setIncrementPct] = useState("8");
  const [promoTitle, setPromoTitle] = useState("");
  const [trainingNotes, setTrainingNotes] = useState("");

  function handleCreateCycle(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createPerformanceCycleAction({
        title: cycleTitle,
        startDate: cycleStart,
        endDate: cycleEnd,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setCycleTitle("");
      setFeedback({ ok: true, text: "Performance cycle created." });
      router.refresh();
    });
  }

  function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await assignGoalKpiAction({
        cycleId: goalCycle,
        employeeId: goalEmp,
        title: goalTitle,
        weightagePercent: Number(goalWeight || 25),
        targetMetric: goalMetric,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setGoalTitle("");
      setGoalMetric("");
      setFeedback({ ok: true, text: "KPI assigned." });
      router.refresh();
    });
  }

  function handleSubmitAppraisal(e: React.FormEvent) {
    e.preventDefault();
    if (!evalTarget) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await submitAppraisalStepAction({
        cycleId: evalTarget.cycleId,
        employeeId: evalTarget.employeeId,
        actionType: evalTarget.actionType,
        rating: Number(rating),
        comments,
        recommendedIncrementPercent:
          evalTarget.actionType !== "SELF_EVALUATION" ? Number(incrementPct || 0) : undefined,
        recommendedPromotionTitle: promoTitle,
        trainingRecommendations: trainingNotes,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setEvalTarget(null);
      setComments("");
      setFeedback({ ok: true, text: "Appraisal submitted." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Performance & Appraisals
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          KPI goal tracking, self-evaluations, manager & HR reviews, and increment/promotion approvals.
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

      <Tabs defaultValue="appraisals">
        <TabsList>
          <TabsTrigger value="appraisals">Appraisals ({appraisals.length})</TabsTrigger>
          <TabsTrigger value="kpis">Goals & KPIs ({goals.length})</TabsTrigger>
          {canManageCycles && <TabsTrigger value="cycles">Review Cycles ({cycles.length})</TabsTrigger>}
        </TabsList>

        <TabsContent value="appraisals" className="space-y-4">
          {appraisals.length === 0 ? (
            <Card className="border-slate-200">
              <CardContent className="py-10 text-center text-sm text-slate-500">
                No active appraisal cycles yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {appraisals.map((a) => (
                <Card key={a.id} className="border-slate-200">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{a.employeeName}</CardTitle>
                        <CardDescription>
                          {a.employeeCode} · {a.designation} · {a.cycleTitle}
                        </CardDescription>
                      </div>
                      <Badge variant={a.stage === AppraisalStage.COMPLETED ? "success" : "default"}>
                        {a.stage.replaceAll("_", " ")}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                      <div>
                        <p className="text-slate-400">Self</p>
                        <p className="font-bold text-slate-800">{a.selfRating ?? "—"}/5</p>
                      </div>
                      <div>
                        <p className="text-slate-400">Manager</p>
                        <p className="font-bold text-slate-800">{a.managerRating ?? "—"}/5</p>
                      </div>
                      <div>
                        <p className="text-slate-400">Final</p>
                        <p className="font-bold text-blue-700">{a.finalRating ?? "—"}/5</p>
                      </div>
                    </div>

                    {(a.recommendedIncrementPercent || a.recommendedPromotionTitle || a.trainingRecommendations) && (
                      <div className="rounded-lg border border-slate-100 p-2.5 text-slate-600">
                        {a.recommendedIncrementPercent ? (
                          <p>Increment Rec: <strong>{a.recommendedIncrementPercent}%</strong></p>
                        ) : null}
                        {a.recommendedPromotionTitle ? (
                          <p>Promotion Rec: <strong>{a.recommendedPromotionTitle}</strong></p>
                        ) : null}
                        {a.trainingRecommendations ? (
                          <p>Training: {a.trainingRecommendations}</p>
                        ) : null}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {a.employeeId === actorEmployeeId &&
                        a.stage === AppraisalStage.SELF_EVALUATION && (
                          <Button
                            size="sm"
                            onClick={() =>
                              setEvalTarget({
                                cycleId: a.cycleId,
                                employeeId: a.employeeId,
                                employeeName: a.employeeName,
                                actionType: "SELF_EVALUATION",
                              })
                            }
                          >
                            <Award className="h-3.5 w-3.5" />
                            Submit Self-Evaluation
                          </Button>
                        )}

                      {canReviewTeam &&
                        a.employeeId !== actorEmployeeId &&
                        (a.stage === AppraisalStage.SELF_EVALUATION ||
                          a.stage === AppraisalStage.MANAGER_REVIEW) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setEvalTarget({
                                cycleId: a.cycleId,
                                employeeId: a.employeeId,
                                employeeName: a.employeeName,
                                actionType: "MANAGER_REVIEW",
                              })
                            }
                          >
                            Manager Evaluation
                          </Button>
                        )}

                      {canManageCycles &&
                        (a.stage === AppraisalStage.HR_REVIEW ||
                          a.stage === AppraisalStage.MANAGEMENT_APPROVED) && (
                          <Button
                            size="sm"
                            onClick={() =>
                              setEvalTarget({
                                cycleId: a.cycleId,
                                employeeId: a.employeeId,
                                employeeName: a.employeeName,
                                actionType: "MANAGEMENT_APPROVAL",
                              })
                            }
                          >
                            Finalize & Approve Rating
                          </Button>
                        )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="kpis" className="space-y-4">
          {canReviewTeam && cycles.length > 0 && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Assign Employee KPI</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateGoal} className="grid gap-3 sm:grid-cols-5">
                  <Select value={goalCycle} onValueChange={setGoalCycle}>
                    <SelectTrigger>
                      <SelectValue placeholder="Cycle" />
                    </SelectTrigger>
                    <SelectContent>
                      {cycles.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={goalEmp} onValueChange={setGoalEmp}>
                    <SelectTrigger>
                      <SelectValue placeholder="Employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.fullName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    required
                    placeholder="KPI Title"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                  />
                  <Input
                    placeholder="Target (e.g. 99.9% uptime)"
                    value={goalMetric}
                    onChange={(e) => setGoalMetric(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={goalWeight}
                      onChange={(e) => setGoalWeight(e.target.value)}
                    />
                    <Button type="submit" disabled={isPending}>
                      <Target className="h-4 w-4" />
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {goals.map((g) => (
              <Card key={g.id} className="border-slate-200">
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{g.title}</p>
                      <p className="text-xs text-slate-500">
                        {g.employeeName} · {g.cycleTitle} · Weight {g.weightagePercent}%
                      </p>
                    </div>
                    <Badge variant={g.status === GoalStatus.COMPLETED ? "success" : "secondary"}>
                      {g.status.replace("_", " ")}
                    </Badge>
                  </div>
                  {g.targetMetric && (
                    <p className="text-xs text-slate-600">Target: {g.targetMetric}</p>
                  )}
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                    <span>
                      Self: <strong>{g.selfScore ?? "—"}/5</strong> · Manager:{" "}
                      <strong>{g.managerScore ?? "—"}/5</strong>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        startTransition(async () => {
                          await scoreGoalKpiAction(g.id, 4.5, GoalStatus.COMPLETED);
                          router.refresh();
                        })
                      }
                    >
                      Mark Met (4.5/5)
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {canManageCycles && (
          <TabsContent value="cycles" className="space-y-4">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Launch Appraisal Cycle</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateCycle} className="grid gap-3 sm:grid-cols-4">
                  <Input
                    required
                    placeholder="Cycle Title (e.g. FY 2082/83 Annual Review)"
                    value={cycleTitle}
                    onChange={(e) => setCycleTitle(e.target.value)}
                  />
                  <Input
                    type="date"
                    required
                    value={cycleStart}
                    onChange={(e) => setCycleStart(e.target.value)}
                  />
                  <Input
                    type="date"
                    required
                    value={cycleEnd}
                    onChange={(e) => setCycleEnd(e.target.value)}
                  />
                  <Button type="submit" disabled={isPending}>
                    <Plus className="h-4 w-4" />
                    Launch Cycle
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      <Dialog
        open={Boolean(evalTarget)}
        onOpenChange={(open) => {
          if (!open) setEvalTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {evalTarget?.actionType.replaceAll("_", " ")} — {evalTarget?.employeeName}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitAppraisal} className="space-y-3">
            <div className="space-y-1">
              <Label>Rating (1 to 5)</Label>
              <Input
                type="number"
                min={1}
                max={5}
                step="0.1"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Evaluation Comments</Label>
              <Textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Key achievements, strengths, and areas of growth..."
              />
            </div>
            {evalTarget?.actionType !== "SELF_EVALUATION" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Increment Recommendation (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={incrementPct}
                      onChange={(e) => setIncrementPct(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Promotion Title (Optional)</Label>
                    <Input
                      value={promoTitle}
                      onChange={(e) => setPromoTitle(e.target.value)}
                      placeholder="e.g. Lead Engineer"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Training Requirements</Label>
                  <Input
                    value={trainingNotes}
                    onChange={(e) => setTrainingNotes(e.target.value)}
                    placeholder="Recommended workshops or certifications"
                  />
                </div>
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEvalTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Submit Evaluation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
