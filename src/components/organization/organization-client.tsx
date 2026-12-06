"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, MapPin, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createBranchAction,
  createDesignationAction,
  createSubsidiaryCompanyAction,
  switchActiveOrganizationAction,
  updateCompanyConfigAction,
} from "@/modules/organization/actions";

interface OrganizationClientProps {
  groupName: string;
  activeOrgId: string;
  companies: Array<{
    id: string;
    name: string;
    slug: string;
    panVatNumber: string | null;
    ssfEmployerNumber: string | null;
    currency: string;
    employeeCount: number;
    branchCount: number;
    departmentCount: number;
    isPrimary: boolean;
  }>;
  activeCompany: {
    id: string;
    name: string;
    panVatNumber: string | null;
    ssfEmployerNumber: string | null;
    registrationNumber: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    currency: string;
    weeklyHolidayDay: number;
    employeeSsfPercent: number;
    employerSsfPercent: number;
    branches: Array<{
      id: string;
      name: string;
      code: string;
      city: string | null;
      address: string | null;
      isHeadOffice: boolean;
    }>;
    departments: Array<{ id: string; name: string; code: string; employeeCount: number }>;
    designations: Array<{ id: string; title: string; code: string; level: number; employeeCount: number }>;
  };
}

export function OrganizationClient({
  groupName,
  activeOrgId,
  companies,
  activeCompany,
}: OrganizationClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // New subsidiary state
  const [subName, setSubName] = useState("");
  const [subSlug, setSubSlug] = useState("");
  const [subPan, setSubPan] = useState("");
  const [subSsf, setSubSsf] = useState("");

  // Active company compliance state
  const [compName, setCompName] = useState(activeCompany.name);
  const [panVat, setPanVat] = useState(activeCompany.panVatNumber ?? "");
  const [ssfNo, setSsfNo] = useState(activeCompany.ssfEmployerNumber ?? "");
  const [regNo, setRegNo] = useState(activeCompany.registrationNumber ?? "");
  const [address, setAddress] = useState(activeCompany.address ?? "");
  const [currency, setCurrency] = useState(activeCompany.currency);
  const [weeklyHolidayDay, setWeeklyHolidayDay] = useState(String(activeCompany.weeklyHolidayDay));
  const [empSsfPct, setEmpSsfPct] = useState(String(activeCompany.employeeSsfPercent));
  const [erSsfPct, setErSsfPct] = useState(String(activeCompany.employerSsfPercent));

  // Branch & designation state
  const [branchName, setBranchName] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [branchCity, setBranchCity] = useState("");

  const [desTitle, setDesTitle] = useState("");
  const [desCode, setDesCode] = useState("");
  const [desLevel, setDesLevel] = useState("1");

  function handleSwitchCompany(id: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await switchActiveOrganizationAction(id);
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message || "Switched company." });
      router.refresh();
    });
  }

  function handleCreateSubsidiary(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createSubsidiaryCompanyAction({
        name: subName,
        slug: subSlug,
        panVatNumber: subPan,
        ssfEmployerNumber: subSsf,
        currency: "NPR",
        weeklyHolidayDay: 6,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setSubName("");
      setSubSlug("");
      setSubPan("");
      setSubSsf("");
      setFeedback({ ok: true, text: res.message || "Subsidiary registered." });
      router.refresh();
    });
  }

  function handleUpdateActiveCompany(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await updateCompanyConfigAction({
        id: activeCompany.id,
        name: compName,
        panVatNumber: panVat,
        ssfEmployerNumber: ssfNo,
        registrationNumber: regNo,
        address,
        currency,
        weeklyHolidayDay: Number(weeklyHolidayDay),
        employeeSsfPercent: Number(empSsfPct),
        employerSsfPercent: Number(erSsfPct),
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message || "Saved company compliance details." });
      router.refresh();
    });
  }

  function handleAddBranch(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createBranchAction({
        name: branchName,
        code: branchCode,
        city: branchCity,
        isHeadOffice: false,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setBranchName("");
      setBranchCode("");
      setBranchCity("");
      setFeedback({ ok: true, text: "Branch created." });
      router.refresh();
    });
  }

  function handleAddDesignation(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createDesignationAction({
        title: desTitle,
        code: desCode,
        level: Number(desLevel || 1),
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setDesTitle("");
      setDesCode("");
      setFeedback({ ok: true, text: "Designation added." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Organization & Multi-Company Group
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Parent Group: <strong>{groupName}</strong> · Manage subsidiary companies, PAN/VAT & SSF
          registration, branches, and designations.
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

      {/* Subsidiaries Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        {companies.map((c) => {
          const isActive = c.id === activeOrgId;
          return (
            <Card
              key={c.id}
              className={
                isActive
                  ? "border-blue-500 bg-blue-50/30 ring-1 ring-blue-500"
                  : "border-slate-200"
              }
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-blue-600" />
                    <CardTitle className="text-base">{c.name}</CardTitle>
                  </div>
                  {isActive && <Badge variant="default">Active</Badge>}
                </div>
                <CardDescription>
                  PAN/VAT: {c.panVatNumber || "Not set"} · SSF: {c.ssfEmployerNumber || "Not set"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>{c.employeeCount} employees</span>
                  <span>{c.branchCount} branches</span>
                  <span>{c.departmentCount} depts</span>
                </div>
                {!isActive && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={isPending}
                    onClick={() => handleSwitchCompany(c.id)}
                  >
                    Switch Workspace to {c.name}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Tabs defaultValue="compliance">
        <TabsList>
          <TabsTrigger value="compliance">Active Company Compliance & SSF</TabsTrigger>
          <TabsTrigger value="branches">Branches ({activeCompany.branches.length})</TabsTrigger>
          <TabsTrigger value="designations">
            Designations ({activeCompany.designations.length})
          </TabsTrigger>
          <TabsTrigger value="new-company">Register Subsidiary</TabsTrigger>
        </TabsList>

        <TabsContent value="compliance">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">
                {activeCompany.name} — Legal, PAN/VAT & SSF Configuration
              </CardTitle>
              <CardDescription>
                Each subsidiary maintains isolated payroll, employee records, tax settings, and SSF configuration.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateActiveCompany} className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Company Name</Label>
                  <Input value={compName} onChange={(e) => setCompName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>PAN / VAT Number</Label>
                  <Input
                    value={panVat}
                    onChange={(e) => setPanVat(e.target.value)}
                    placeholder="e.g. 609876543"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>SSF Employer Registration No.</Label>
                  <Input
                    value={ssfNo}
                    onChange={(e) => setSsfNo(e.target.value)}
                    placeholder="e.g. SSF-NP-2079-001"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Company Reg. No.</Label>
                  <Input value={regNo} onChange={(e) => setRegNo(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Head Office Address</Label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <Input
                    value={currency}
                    maxLength={3}
                    onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Weekly Holiday (0=Sun .. 6=Sat)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={6}
                    value={weeklyHolidayDay}
                    onChange={(e) => setWeeklyHolidayDay(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Employee SSF % (Default 11%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={empSsfPct}
                    onChange={(e) => setEmpSsfPct(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Employer SSF % (Default 20%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={erSsfPct}
                    onChange={(e) => setErSsfPct(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" disabled={isPending}>
                    <ShieldCheck className="h-4 w-4" />
                    Save Company Configuration
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branches" className="space-y-4">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Add Company Branch</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddBranch} className="grid gap-3 sm:grid-cols-4">
                <Input
                  required
                  placeholder="Branch Name (e.g. Pokhara Branch)"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                />
                <Input
                  required
                  placeholder="Code (e.g. PKR)"
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                />
                <Input
                  placeholder="City"
                  value={branchCity}
                  onChange={(e) => setBranchCity(e.target.value)}
                />
                <Button type="submit" disabled={isPending}>
                  <Plus className="h-4 w-4" />
                  Add Branch
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeCompany.branches.map((b) => (
              <Card key={b.id} className="border-slate-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-900">{b.name}</p>
                    <Badge variant={b.isHeadOffice ? "default" : "secondary"}>{b.code}</Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {b.city || b.address || "Nepal"}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="designations" className="space-y-4">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Add Designation</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddDesignation} className="grid gap-3 sm:grid-cols-4">
                <Input
                  required
                  placeholder="Title (e.g. Senior Officer)"
                  value={desTitle}
                  onChange={(e) => setDesTitle(e.target.value)}
                />
                <Input
                  required
                  placeholder="Code (e.g. SR-OFF)"
                  value={desCode}
                  onChange={(e) => setDesCode(e.target.value)}
                />
                <Input
                  type="number"
                  min={1}
                  max={20}
                  placeholder="Hierarchy Level"
                  value={desLevel}
                  onChange={(e) => setDesLevel(e.target.value)}
                />
                <Button type="submit" disabled={isPending}>
                  <Plus className="h-4 w-4" />
                  Add Designation
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 sm:grid-cols-3">
            {activeCompany.designations.map((d) => (
              <Card key={d.id} className="border-slate-200">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold text-slate-900">{d.title}</p>
                    <p className="text-xs text-slate-500">
                      {d.code} · Level {d.level}
                    </p>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="new-company">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Register New Subsidiary Company</CardTitle>
              <CardDescription>
                Creates a new subsidiary under {groupName} with isolated branches, shifts, and Nepal salary structure.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateSubsidiary} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Subsidiary Company Name *</Label>
                  <Input
                    required
                    placeholder="e.g. Himalayan Capserv Ltd."
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>URL Slug *</Label>
                  <Input
                    required
                    placeholder="himalayan-capserv"
                    value={subSlug}
                    onChange={(e) => setSubSlug(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>PAN / VAT Number</Label>
                  <Input
                    placeholder="601234567"
                    value={subPan}
                    onChange={(e) => setSubPan(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>SSF Employer Registration No.</Label>
                  <Input
                    placeholder="SSF-NP-2080-002"
                    value={subSsf}
                    onChange={(e) => setSubSsf(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" disabled={isPending}>
                    <Plus className="h-4 w-4" />
                    Register Subsidiary
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
