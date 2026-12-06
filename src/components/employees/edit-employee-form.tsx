"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ContractCategory, EmploymentStatus, Gender, MaritalStatus, Role } from "@prisma/client";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateEmployeeAction, updateOwnContactAction } from "@/modules/employees/actions";

interface EditEmployeeFormProps {
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    email: string;
    role: Role;
    phone: string | null;
    emergencyContact: string | null;
    emergencyContactRelation: string | null;
    departmentId: string;
    designation: string;
    managerId: string | null;
    joiningDateIso: string;
    status: EmploymentStatus;
    workLocation: string | null;
    baseSalaryMinor: number | null;
    currency: string;
    dateOfBirthIso: string;
    gender: Gender | null;
    maritalStatus: MaritalStatus | null;
    citizenshipNumber: string | null;
    citizenshipIssuedDistrict: string | null;
    panNumber: string | null;
    currentAddress: string | null;
    permanentAddress: string | null;
    contractCategory: ContractCategory;
    noticePeriodDays: number;
    workingHoursPerDay: number;
    bankName: string | null;
    bankBranch: string | null;
    bankAccountNumber: string | null;
    ssfNumber: string | null;
    ssfEnrolled: boolean;
  };
  departments: Array<{ id: string; name: string }>;
  managers: Array<{ id: string; fullName: string; employeeCode: string }>;
  canEditFull: boolean;
  canEditOwnContact: boolean;
}

export function EditEmployeeForm({
  employee,
  departments,
  managers,
  canEditFull,
  canEditOwnContact,
}: EditEmployeeFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [employeeCode, setEmployeeCode] = useState(employee.employeeCode);
  const [fullName, setFullName] = useState(employee.fullName);
  const [email, setEmail] = useState(employee.email);
  const [role, setRole] = useState<Role>(employee.role);
  const [departmentId, setDepartmentId] = useState(employee.departmentId);
  const [designation, setDesignation] = useState(employee.designation);
  const [managerId, setManagerId] = useState(employee.managerId ?? "NONE");
  const [joiningDate, setJoiningDate] = useState(employee.joiningDateIso);
  const [status, setStatus] = useState<EmploymentStatus>(employee.status);
  const [workLocation, setWorkLocation] = useState(employee.workLocation ?? "");
  const [phone, setPhone] = useState(employee.phone ?? "");
  const [emergencyContact, setEmergencyContact] = useState(employee.emergencyContact ?? "");
  const [emergencyRelation, setEmergencyRelation] = useState(
    employee.emergencyContactRelation ?? ""
  );
  const [baseSalaryMajor, setBaseSalaryMajor] = useState(
    employee.baseSalaryMinor !== null ? String((employee.baseSalaryMinor / 100).toFixed(2)) : "0"
  );

  // Extended Nepal HRIS fields
  const [dob, setDob] = useState(employee.dateOfBirthIso);
  const [gender, setGender] = useState<string>(employee.gender ?? "NONE");
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>(
    employee.maritalStatus ?? MaritalStatus.SINGLE
  );
  const [citizenshipNo, setCitizenshipNo] = useState(employee.citizenshipNumber ?? "");
  const [citizenshipDistrict, setCitizenshipDistrict] = useState(
    employee.citizenshipIssuedDistrict ?? ""
  );
  const [panNo, setPanNo] = useState(employee.panNumber ?? "");
  const [currentAddress, setCurrentAddress] = useState(employee.currentAddress ?? "");
  const [permanentAddress, setPermanentAddress] = useState(employee.permanentAddress ?? "");
  const [contractCategory, setContractCategory] = useState<ContractCategory>(
    employee.contractCategory
  );
  const [noticeDays, setNoticeDays] = useState(String(employee.noticePeriodDays));
  const [bankName, setBankName] = useState(employee.bankName ?? "");
  const [bankBranch, setBankBranch] = useState(employee.bankBranch ?? "");
  const [bankAccount, setBankAccount] = useState(employee.bankAccountNumber ?? "");
  const [ssfNumber, setSsfNumber] = useState(employee.ssfNumber ?? "");
  const [ssfEnrolled, setSsfEnrolled] = useState(employee.ssfEnrolled);

  function handleFullSave(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    startTransition(async () => {
      const res = await updateEmployeeAction({
        id: employee.id,
        employeeCode,
        fullName,
        email,
        role,
        phone,
        emergencyContact,
        emergencyContactRelation: emergencyRelation,
        departmentId,
        designation,
        managerId: managerId === "NONE" ? "" : managerId,
        joiningDate,
        status,
        workLocation,
        baseSalaryMajor: Number(baseSalaryMajor || 0),
        currency: employee.currency || "NPR",
        dateOfBirth: dob,
        gender: gender === "NONE" ? undefined : (gender as Gender),
        maritalStatus,
        citizenshipNumber: citizenshipNo,
        citizenshipIssuedDistrict: citizenshipDistrict,
        panNumber: panNo,
        currentAddress,
        permanentAddress,
        contractCategory,
        noticePeriodDays: Number(noticeDays || 30),
        bankName,
        bankBranch,
        bankAccountNumber: bankAccount,
        ssfNumber,
        ssfEnrolled,
      });

      if (!res.success) {
        setError(res.error);
        return;
      }
      setMessage("Employee profile updated.");
      router.refresh();
    });
  }

  function handleSelfContactSave(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    startTransition(async () => {
      const res = await updateOwnContactAction({
        phone,
        emergencyContact,
        currentAddress,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setMessage("Contact details saved.");
      router.refresh();
    });
  }

  if (!canEditFull && !canEditOwnContact) {
    return null;
  }

  if (!canEditFull && canEditOwnContact) {
    return (
      <form onSubmit={handleSelfContactSave} className="space-y-4">
        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {message}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="selfPhone">Phone Number</Label>
            <Input
              id="selfPhone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+977 98..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="selfEmergency">Emergency Contact</Label>
            <Input
              id="selfEmergency"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="selfAddr">Current Address</Label>
            <Input
              id="selfAddr"
              value={currentAddress}
              onChange={(e) => setCurrentAddress(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={isPending}>
            <Save className="h-4 w-4" />
            {isPending ? "Saving..." : "Update My Contact Info"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleFullSave} className="space-y-5">
      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Employee Code</Label>
          <Input value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label>Full Name</Label>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label>Work Email</Label>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label>Role</Label>
          <Select value={role} onValueChange={(v) => setRole(v as Role)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={Role.EMPLOYEE}>Employee</SelectItem>
              <SelectItem value={Role.MANAGER}>Manager</SelectItem>
              <SelectItem value={Role.SUPER_ADMIN}>HR Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Department</Label>
          <Select value={departmentId} onValueChange={setDepartmentId}>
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
        </div>

        <div className="space-y-1.5">
          <Label>Designation</Label>
          <Input value={designation} onChange={(e) => setDesignation(e.target.value)} required />
        </div>

        <div className="space-y-1.5">
          <Label>Contract Category</Label>
          <Select
            value={contractCategory}
            onValueChange={(v) => setContractCategory(v as ContractCategory)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.values(ContractCategory).map((c) => (
                <SelectItem key={c} value={c}>
                  {c.replace("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label>Reporting Manager</Label>
          <Select value={managerId} onValueChange={setManagerId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">None</SelectItem>
              {managers
                .filter((m) => m.id !== employee.id)
                .map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.fullName} ({m.employeeCode})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as EmploymentStatus)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={EmploymentStatus.ACTIVE}>Active</SelectItem>
              <SelectItem value={EmploymentStatus.ON_LEAVE}>On Leave</SelectItem>
              <SelectItem value={EmploymentStatus.TERMINATED}>Terminated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Joining Date</Label>
          <Input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} />
        </div>

        <div className="space-y-1.5">
          <Label>Notice Period (Days)</Label>
          <Input
            type="number"
            min={0}
            value={noticeDays}
            onChange={(e) => setNoticeDays(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label>Date of Birth</Label>
          <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Gender</Label>
          <Select value={gender} onValueChange={setGender}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Unspecified</SelectItem>
              <SelectItem value={Gender.MALE}>Male</SelectItem>
              <SelectItem value={Gender.FEMALE}>Female</SelectItem>
              <SelectItem value={Gender.OTHER}>Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Marital Status (Tax Slab)</Label>
          <Select
            value={maritalStatus}
            onValueChange={(v) => setMaritalStatus(v as MaritalStatus)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={MaritalStatus.SINGLE}>Single</SelectItem>
              <SelectItem value={MaritalStatus.MARRIED}>Married</SelectItem>
              <SelectItem value={MaritalStatus.OTHER}>Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Base Salary ({employee.currency})</Label>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={baseSalaryMajor}
            onChange={(e) => setBaseSalaryMajor(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label>Citizenship Number</Label>
          <Input value={citizenshipNo} onChange={(e) => setCitizenshipNo(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Issued District</Label>
          <Input
            value={citizenshipDistrict}
            onChange={(e) => setCitizenshipDistrict(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>PAN Number</Label>
          <Input value={panNo} onChange={(e) => setPanNo(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>SSF ID Number</Label>
          <Input value={ssfNumber} onChange={(e) => setSsfNumber(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label>Bank Name</Label>
          <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Bank Branch</Label>
          <Input value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Bank Account No.</Label>
          <Input value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} />
        </div>
        <div className="flex items-end pb-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={ssfEnrolled}
              onChange={(e) => setSsfEnrolled(e.target.checked)}
              className="rounded border-slate-300"
            />
            Enrolled in Nepal SSF (11% + 20%)
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label>Phone</Label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Emergency Contact</Label>
          <Input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Relationship</Label>
          <Input value={emergencyRelation} onChange={(e) => setEmergencyRelation(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Work Location</Label>
          <Input value={workLocation} onChange={(e) => setWorkLocation(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Current Address</Label>
          <Input value={currentAddress} onChange={(e) => setCurrentAddress(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Permanent Address</Label>
          <Input value={permanentAddress} onChange={(e) => setPermanentAddress(e.target.value)} />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          <Save className="h-4 w-4" />
          {isPending ? "Saving..." : "Save Profile Changes"}
        </Button>
      </div>
    </form>
  );
}
