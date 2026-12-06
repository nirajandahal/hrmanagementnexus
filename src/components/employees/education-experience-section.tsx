"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, GraduationCap, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDisplayDate } from "@/lib/date";
import {
  addEmployeeEducationAction,
  addEmployeeExperienceAction,
} from "@/modules/employees/actions";

interface Props {
  employeeId: string;
  canEdit: boolean;
  educations: Array<{
    id: string;
    degree: string;
    institution: string;
    fieldOfStudy: string | null;
    passedYear: number | null;
    grade: string | null;
  }>;
  experiences: Array<{
    id: string;
    companyName: string;
    jobTitle: string;
    startDateIso: string;
    endDateIso: string | null;
    responsibilities: string | null;
  }>;
}

export function EducationExperienceSection({
  employeeId,
  canEdit,
  educations,
  experiences,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [degree, setDegree] = useState("");
  const [institution, setInstitution] = useState("");
  const [passedYear, setPassedYear] = useState("");

  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  function handleAddEdu(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await addEmployeeEducationAction({
        employeeId,
        degree,
        institution,
        passedYear: passedYear ? Number(passedYear) : undefined,
      });
      if (res.success) {
        setDegree("");
        setInstitution("");
        setPassedYear("");
        router.refresh();
      }
    });
  }

  function handleAddExp(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await addEmployeeExperienceAction({
        employeeId,
        companyName,
        jobTitle,
        startDate,
        endDate,
      });
      if (res.success) {
        setCompanyName("");
        setJobTitle("");
        setStartDate("");
        setEndDate("");
        router.refresh();
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GraduationCap className="h-4 w-4 text-blue-600" />
            Education History
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {canEdit && (
            <form onSubmit={handleAddEdu} className="grid gap-2 sm:grid-cols-4">
              <Input
                required
                placeholder="Degree"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
              />
              <Input
                required
                placeholder="Institution"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Year"
                value={passedYear}
                onChange={(e) => setPassedYear(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={isPending}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </form>
          )}

          {educations.length === 0 ? (
            <p className="text-xs text-slate-500">No education records added.</p>
          ) : (
            <div className="space-y-2">
              {educations.map((ed) => (
                <div key={ed.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs">
                  <p className="font-semibold text-slate-900">{ed.degree}</p>
                  <p className="text-slate-600">
                    {ed.institution} {ed.passedYear ? `· ${ed.passedYear}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Briefcase className="h-4 w-4 text-blue-600" />
            Prior Work Experience
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {canEdit && (
            <form onSubmit={handleAddExp} className="grid gap-2 sm:grid-cols-2">
              <Input
                required
                placeholder="Company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
              <Input
                required
                placeholder="Job Title"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
              <Input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={isPending}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          )}

          {experiences.length === 0 ? (
            <p className="text-xs text-slate-500">No prior experience records added.</p>
          ) : (
            <div className="space-y-2">
              {experiences.map((ex) => (
                <div key={ex.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs">
                  <p className="font-semibold text-slate-900">
                    {ex.jobTitle} · {ex.companyName}
                  </p>
                  <p className="text-slate-500">
                    {formatDisplayDate(ex.startDateIso)} –{" "}
                    {ex.endDateIso ? formatDisplayDate(ex.endDateIso) : "Present"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
