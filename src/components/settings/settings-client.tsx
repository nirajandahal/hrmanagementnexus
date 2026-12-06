"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateOwnContactAction } from "@/modules/employees/actions";
import { changePasswordAction, updateOrganizationAction } from "@/modules/settings/actions";

interface SettingsClientProps {
  profile: {
    fullName: string;
    email: string;
    phone: string;
    emergencyContact: string;
  } | null;
  organization: {
    id: string;
    name: string;
    currency: string;
    timezone: string;
  } | null;
  isSuperAdmin: boolean;
}

export function SettingsClient({ profile, organization, isSuperAdmin }: SettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [emergencyContact, setEmergencyContact] = useState(profile?.emergencyContact ?? "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [orgName, setOrgName] = useState(organization?.name ?? "");
  const [orgCurrency, setOrgCurrency] = useState(organization?.currency ?? "USD");
  const [orgTimezone, setOrgTimezone] = useState(organization?.timezone ?? "UTC");

  function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await updateOwnContactAction({ phone, emergencyContact });
      if (!res.success) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      setFeedback({ type: "ok", text: "Personal contact info updated." });
      router.refresh();
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await changePasswordAction({ currentPassword, newPassword });
      if (!res.success) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setFeedback({ type: "ok", text: "Password updated successfully." });
    });
  }

  function handleSaveOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!organization) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await updateOrganizationAction({
        id: organization.id,
        name: orgName,
        currency: orgCurrency,
        timezone: orgTimezone,
      });
      if (!res.success) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      setFeedback({ type: "ok", text: "Organization settings saved." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account & Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your personal contact information, security credentials, and workspace defaults.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {profile && (
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Personal Contact Info</CardTitle>
              <CardDescription>
                Signed in as {profile.fullName} ({profile.email})
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveContact} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="settingsPhone">Phone Number</Label>
                  <Input
                    id="settingsPhone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0100"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settingsEmergency">Emergency Contact</Label>
                  <Input
                    id="settingsEmergency"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Contact Name (+1 415-555-0199)"
                  />
                </div>
                <Button type="submit" disabled={isPending}>
                  <Save className="h-4 w-4" />
                  Save Contact Info
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Security & Password</CardTitle>
            <CardDescription>Update your login password (minimum 8 characters).</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="currPass">Current Password</Label>
                <Input
                  id="currPass"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newPass">New Password</Label>
                <Input
                  id="newPass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <Button type="submit" variant="outline" disabled={isPending}>
                <KeyRound className="h-4 w-4" />
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {isSuperAdmin && organization && (
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base">Organization Profile (HR Admin)</CardTitle>
            <CardDescription>
              Multi-company foundation settings for currency and timezone defaults.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveOrg} className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="orgName">Company Name</Label>
                <Input
                  id="orgName"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orgCurr">Default Currency</Label>
                <Input
                  id="orgCurr"
                  required
                  maxLength={3}
                  value={orgCurrency}
                  onChange={(e) => setOrgCurrency(e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orgTz">Timezone</Label>
                <Input
                  id="orgTz"
                  required
                  value={orgTimezone}
                  onChange={(e) => setOrgTimezone(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <Button type="submit" disabled={isPending}>
                  <Building2 className="h-4 w-4" />
                  Save Organization Settings
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
