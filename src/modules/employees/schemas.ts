import { z } from "zod";
import { ContractCategory, EmploymentStatus, Gender, MaritalStatus, Role } from "@prisma/client";

export const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(2, "Employee code is required").max(32),
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid work email is required").toLowerCase(),
  password: z.string().min(8, "Initial password must be at least 8 characters"),
  role: z.nativeEnum(Role).default(Role.EMPLOYEE),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  emergencyContact: z.string().trim().max(120).optional().or(z.literal("")),
  emergencyContactRelation: z.string().trim().max(60).optional().or(z.literal("")),
  departmentId: z.string().min(1, "Department is required"),
  designation: z.string().trim().min(2, "Designation is required").max(100),
  branchId: z.string().optional().or(z.literal("")),
  managerId: z.string().optional().or(z.literal("")),
  joiningDate: z.string().min(1, "Joining date is required"),
  status: z.nativeEnum(EmploymentStatus).default(EmploymentStatus.ACTIVE),
  workLocation: z.string().trim().max(80).optional().or(z.literal("")),
  baseSalaryMajor: z.coerce.number().min(0, "Base salary cannot be negative").default(0),
  currency: z.string().trim().length(3).default("NPR"),

  // Extended HRIS & Nepal Statutory fields (optional for backward compatibility)
  dateOfBirth: z.string().optional().or(z.literal("")),
  gender: z.nativeEnum(Gender).optional(),
  maritalStatus: z.nativeEnum(MaritalStatus).optional(),
  citizenshipNumber: z.string().trim().max(50).optional().or(z.literal("")),
  citizenshipIssuedDistrict: z.string().trim().max(60).optional().or(z.literal("")),
  panNumber: z.string().trim().max(30).optional().or(z.literal("")),
  currentAddress: z.string().trim().max(200).optional().or(z.literal("")),
  permanentAddress: z.string().trim().max(200).optional().or(z.literal("")),
  contractCategory: z.nativeEnum(ContractCategory).optional(),
  probationEndDate: z.string().optional().or(z.literal("")),
  contractEndDate: z.string().optional().or(z.literal("")),
  noticePeriodDays: z.coerce.number().int().min(0).max(180).optional(),
  workingHoursPerDay: z.coerce.number().min(1).max(12).optional(),
  bankName: z.string().trim().max(100).optional().or(z.literal("")),
  bankBranch: z.string().trim().max(100).optional().or(z.literal("")),
  bankAccountNumber: z.string().trim().max(60).optional().or(z.literal("")),
  ssfNumber: z.string().trim().max(60).optional().or(z.literal("")),
  ssfEnrolled: z.boolean().optional(),
});

export const updateEmployeeSchema = z.object({
  id: z.string().min(1),
  employeeCode: z.string().trim().min(2).max(32),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  role: z.nativeEnum(Role),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  emergencyContact: z.string().trim().max(120).optional().or(z.literal("")),
  emergencyContactRelation: z.string().trim().max(60).optional().or(z.literal("")),
  departmentId: z.string().min(1),
  designation: z.string().trim().min(2).max(100),
  branchId: z.string().optional().or(z.literal("")),
  managerId: z.string().optional().or(z.literal("")),
  joiningDate: z.string().min(1),
  status: z.nativeEnum(EmploymentStatus),
  workLocation: z.string().trim().max(80).optional().or(z.literal("")),
  baseSalaryMajor: z.coerce.number().min(0).default(0),
  currency: z.string().trim().length(3).default("NPR"),

  dateOfBirth: z.string().optional().or(z.literal("")),
  gender: z.nativeEnum(Gender).optional(),
  maritalStatus: z.nativeEnum(MaritalStatus).optional(),
  citizenshipNumber: z.string().trim().max(50).optional().or(z.literal("")),
  citizenshipIssuedDistrict: z.string().trim().max(60).optional().or(z.literal("")),
  panNumber: z.string().trim().max(30).optional().or(z.literal("")),
  currentAddress: z.string().trim().max(200).optional().or(z.literal("")),
  permanentAddress: z.string().trim().max(200).optional().or(z.literal("")),
  contractCategory: z.nativeEnum(ContractCategory).optional(),
  probationEndDate: z.string().optional().or(z.literal("")),
  contractEndDate: z.string().optional().or(z.literal("")),
  noticePeriodDays: z.coerce.number().int().min(0).max(180).optional(),
  workingHoursPerDay: z.coerce.number().min(1).max(12).optional(),
  bankName: z.string().trim().max(100).optional().or(z.literal("")),
  bankBranch: z.string().trim().max(100).optional().or(z.literal("")),
  bankAccountNumber: z.string().trim().max(60).optional().or(z.literal("")),
  ssfNumber: z.string().trim().max(60).optional().or(z.literal("")),
  ssfEnrolled: z.boolean().optional(),
  isVerified: z.boolean().optional(),
});

export const updateOwnContactSchema = z.object({
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  emergencyContact: z.string().trim().max(120).optional().or(z.literal("")),
  currentAddress: z.string().trim().max(200).optional().or(z.literal("")),
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, "Department name is required").max(80),
  code: z.string().trim().min(2, "Department code is required").max(16).toUpperCase(),
  description: z.string().trim().max(240).optional().or(z.literal("")),
});

export const addEducationSchema = z.object({
  employeeId: z.string().min(1),
  degree: z.string().trim().min(2).max(100),
  institution: z.string().trim().min(2).max(140),
  fieldOfStudy: z.string().trim().max(100).optional().or(z.literal("")),
  passedYear: z.coerce.number().int().min(1950).max(2100).optional(),
  grade: z.string().trim().max(30).optional().or(z.literal("")),
});

export const addExperienceSchema = z.object({
  employeeId: z.string().min(1),
  companyName: z.string().trim().min(2).max(120),
  jobTitle: z.string().trim().min(2).max(100),
  startDate: z.string().min(1),
  endDate: z.string().optional().or(z.literal("")),
  responsibilities: z.string().trim().max(400).optional().or(z.literal("")),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type UpdateOwnContactInput = z.infer<typeof updateOwnContactSchema>;
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
