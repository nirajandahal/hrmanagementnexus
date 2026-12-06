-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "MaritalStatus" AS ENUM ('SINGLE', 'MARRIED', 'OTHER');

-- CreateEnum
CREATE TYPE "ContractCategory" AS ENUM ('PERMANENT', 'TIME_BASED', 'WORK_BASED', 'CASUAL', 'PART_TIME');

-- CreateEnum
CREATE TYPE "HalfDaySession" AS ENUM ('FIRST_HALF', 'SECOND_HALF');

-- CreateEnum
CREATE TYPE "AttendanceSource" AS ENUM ('WEB', 'BIOMETRIC', 'MOBILE_GPS', 'MANUAL');

-- CreateEnum
CREATE TYPE "WorkMode" AS ENUM ('OFFICE', 'REMOTE', 'FIELD');

-- CreateEnum
CREATE TYPE "RegularizationStatus" AS ENUM ('PENDING', 'MANAGER_APPROVED', 'HR_VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ManpowerStatus" AS ENUM ('PENDING_DEPT_HEAD', 'PENDING_HR', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "VacancyStatus" AS ENUM ('OPEN', 'ON_HOLD', 'CLOSED');

-- CreateEnum
CREATE TYPE "CandidateStage" AS ENUM ('APPLIED', 'SCREENING', 'INTERVIEW', 'SELECTED', 'OFFER_SENT', 'AGREEMENT_SIGNED', 'HIRED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SalaryComponentType" AS ENUM ('EARNING', 'DEDUCTION');

-- CreateEnum
CREATE TYPE "CalculationMethod" AS ENUM ('FIXED', 'PERCENT_OF_BASIC');

-- CreateEnum
CREATE TYPE "PayrollStatus" AS ENUM ('DRAFT', 'HR_VERIFIED', 'FINANCE_APPROVED', 'LOCKED');

-- CreateEnum
CREATE TYPE "PerformanceCycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'REVIEW', 'COMPLETED');

-- CreateEnum
CREATE TYPE "GoalStatus" AS ENUM ('ON_TRACK', 'AT_RISK', 'COMPLETED');

-- CreateEnum
CREATE TYPE "AppraisalStage" AS ENUM ('SELF_EVALUATION', 'MANAGER_REVIEW', 'DEPT_HEAD_REVIEW', 'HR_REVIEW', 'MANAGEMENT_APPROVED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "HrRequestType" AS ENUM ('ADVANCE_SALARY', 'LOAN', 'EMPLOYMENT_LETTER', 'SALARY_CERTIFICATE', 'ASSET_REQUEST', 'OTHER');

-- CreateEnum
CREATE TYPE "HrRequestStatus" AS ENUM ('PENDING', 'MANAGER_APPROVED', 'HR_APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SeparationType" AS ENUM ('VOLUNTARY_RESIGNATION', 'TERMINATION', 'RETRENCHMENT', 'RETIREMENT', 'CONTRACT_EXPIRY', 'DEATH');

-- CreateEnum
CREATE TYPE "SeparationStatus" AS ENUM ('SUBMITTED', 'DEPT_REVIEW', 'HR_REVIEW', 'MANAGEMENT_APPROVED', 'CLEARANCE_IN_PROGRESS', 'SETTLED', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DocumentCategory" ADD VALUE 'CITIZENSHIP';
ALTER TYPE "DocumentCategory" ADD VALUE 'CERTIFICATE';
ALTER TYPE "DocumentCategory" ADD VALUE 'EXPERIENCE_LETTER';

-- AlterEnum
ALTER TYPE "LeaveRequestStatus" ADD VALUE 'MANAGER_APPROVED';

-- AlterTable
ALTER TABLE "AttendanceLog" ADD COLUMN     "breakMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "earlyDepartureMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "gpsLat" DOUBLE PRECISION,
ADD COLUMN     "gpsLng" DOUBLE PRECISION,
ADD COLUMN     "gpsLocationLabel" TEXT,
ADD COLUMN     "isLocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lateMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "overtimeMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "shiftId" TEXT,
ADD COLUMN     "source" "AttendanceSource" NOT NULL DEFAULT 'WEB',
ADD COLUMN     "workMode" "WorkMode" NOT NULL DEFAULT 'OFFICE';

-- AlterTable
ALTER TABLE "EmployeeProfile" ADD COLUMN     "bankAccountNumber" TEXT,
ADD COLUMN     "bankBranch" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "branchId" TEXT,
ADD COLUMN     "citizenshipIssuedDistrict" TEXT,
ADD COLUMN     "citizenshipNumber" TEXT,
ADD COLUMN     "contractCategory" "ContractCategory" NOT NULL DEFAULT 'PERMANENT',
ADD COLUMN     "contractEndDate" DATE,
ADD COLUMN     "currentAddress" TEXT,
ADD COLUMN     "dateOfBirth" DATE,
ADD COLUMN     "designationId" TEXT,
ADD COLUMN     "emergencyContactRelation" TEXT,
ADD COLUMN     "gender" "Gender",
ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maritalStatus" "MaritalStatus" DEFAULT 'SINGLE',
ADD COLUMN     "noticePeriodDays" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "panNumber" TEXT,
ADD COLUMN     "permanentAddress" TEXT,
ADD COLUMN     "probationEndDate" DATE,
ADD COLUMN     "ssfContributionBaseMinor" INTEGER,
ADD COLUMN     "ssfEnrolled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "ssfNumber" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "workingHoursPerDay" DOUBLE PRECISION NOT NULL DEFAULT 8,
ALTER COLUMN "currency" SET DEFAULT 'NPR';

-- AlterTable
ALTER TABLE "LeaveBalance" ADD COLUMN     "carriedForward" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "encashed" DOUBLE PRECISION NOT NULL DEFAULT 0,
ALTER COLUMN "allocated" SET DATA TYPE DOUBLE PRECISION,
ALTER COLUMN "used" SET DEFAULT 0,
ALTER COLUMN "used" SET DATA TYPE DOUBLE PRECISION,
ALTER COLUMN "remaining" SET DATA TYPE DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "LeaveRequest" ADD COLUMN     "halfDaySession" "HalfDaySession",
ADD COLUMN     "isEmergency" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isHalfDay" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "managerApprovedAt" TIMESTAMP(3),
ADD COLUMN     "managerApprovedById" TEXT,
ALTER COLUMN "businessDays" SET DATA TYPE DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "LeaveType" ADD COLUMN     "accrualPerDaysWorked" DOUBLE PRECISION,
ADD COLUMN     "allowCarryForward" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "allowEncashment" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "allowHalfDay" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "genderRestriction" "Gender",
ADD COLUMN     "maxAccumulationDays" DOUBLE PRECISION,
ADD COLUMN     "paidDaysCap" INTEGER,
ADD COLUMN     "requiresHrApproval" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "defaultAnnualQuota" SET DATA TYPE DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "address" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "employeePfPercent" DOUBLE PRECISION NOT NULL DEFAULT 10.0,
ADD COLUMN     "employeeSsfPercent" DOUBLE PRECISION NOT NULL DEFAULT 11.0,
ADD COLUMN     "employerGratuityPct" DOUBLE PRECISION NOT NULL DEFAULT 8.33,
ADD COLUMN     "employerInsurancePct" DOUBLE PRECISION NOT NULL DEFAULT 1.67,
ADD COLUMN     "employerPfPercent" DOUBLE PRECISION NOT NULL DEFAULT 10.0,
ADD COLUMN     "employerSsfPercent" DOUBLE PRECISION NOT NULL DEFAULT 20.0,
ADD COLUMN     "employerSstPct" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
ADD COLUMN     "fiscalYearStartMonth" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "groupId" TEXT,
ADD COLUMN     "isPrimary" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "panVatNumber" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "registrationNumber" TEXT,
ADD COLUMN     "ssfEmployerNumber" TEXT,
ADD COLUMN     "weeklyHolidayDay" INTEGER NOT NULL DEFAULT 6,
ALTER COLUMN "currency" SET DEFAULT 'NPR',
ALTER COLUMN "timezone" SET DEFAULT 'Asia/Kathmandu';

-- CreateTable
CREATE TABLE "OrganizationGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrganizationGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyBranch" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "phone" TEXT,
    "isHeadOffice" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyBranch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Designation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Designation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeEducation" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "fieldOfStudy" TEXT,
    "passedYear" INTEGER,
    "grade" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeEducation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeExperience" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "responsibilities" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeExperience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManpowerRequest" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "designationTitle" TEXT NOT NULL,
    "headcount" INTEGER NOT NULL DEFAULT 1,
    "employmentCategory" "ContractCategory" NOT NULL DEFAULT 'PERMANENT',
    "justification" TEXT NOT NULL,
    "status" "ManpowerStatus" NOT NULL DEFAULT 'PENDING_DEPT_HEAD',
    "deptHeadApprovedById" TEXT,
    "hrApprovedById" TEXT,
    "reviewComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ManpowerRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobVacancy" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "manpowerRequestId" TEXT,
    "departmentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "employmentCategory" "ContractCategory" NOT NULL DEFAULT 'PERMANENT',
    "description" TEXT NOT NULL,
    "workingHoursDesc" TEXT NOT NULL DEFAULT '48 hours/week (8 hrs/day, 30-min rest break after 5 hrs)',
    "probationMonths" INTEGER NOT NULL DEFAULT 6,
    "noticePeriodDays" INTEGER NOT NULL DEFAULT 30,
    "salaryMinMinor" INTEGER NOT NULL DEFAULT 0,
    "salaryMaxMinor" INTEGER NOT NULL DEFAULT 0,
    "closingDate" DATE,
    "status" "VacancyStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobVacancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateApplication" (
    "id" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "coverNote" TEXT,
    "cvSummary" TEXT,
    "stage" "CandidateStage" NOT NULL DEFAULT 'APPLIED',
    "interviewDate" TIMESTAMP(3),
    "interviewNotes" TEXT,
    "evaluationScore" INTEGER,
    "offerSalaryMinor" INTEGER,
    "probationMonths" INTEGER NOT NULL DEFAULT 6,
    "noticePeriodDays" INTEGER NOT NULL DEFAULT 30,
    "proposedStartDate" DATE,
    "agreementAccepted" BOOLEAN NOT NULL DEFAULT false,
    "convertedEmployeeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveEncashmentRequest" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "daysEncashed" DOUBLE PRECISION NOT NULL,
    "amountMinor" INTEGER NOT NULL DEFAULT 0,
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "approvedById" TEXT,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveEncashmentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkShift" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "startTime" TEXT NOT NULL DEFAULT '09:00',
    "endTime" TEXT NOT NULL DEFAULT '17:30',
    "breakMinutes" INTEGER NOT NULL DEFAULT 30,
    "graceLateMinutes" INTEGER NOT NULL DEFAULT 15,
    "normalDailyMinutes" INTEGER NOT NULL DEFAULT 480,
    "maxWeeklyMinutes" INTEGER NOT NULL DEFAULT 2880,
    "maxDailyOvertimeMinutes" INTEGER NOT NULL DEFAULT 240,
    "maxWeeklyOvertimeMinutes" INTEGER NOT NULL DEFAULT 1440,
    "overtimeMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.5,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkShift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceRegularization" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "attendanceDate" DATE NOT NULL,
    "requestedClockIn" TIMESTAMP(3) NOT NULL,
    "requestedClockOut" TIMESTAMP(3) NOT NULL,
    "workMode" "WorkMode" NOT NULL DEFAULT 'OFFICE',
    "reason" TEXT NOT NULL,
    "status" "RegularizationStatus" NOT NULL DEFAULT 'PENDING',
    "managerApprovedById" TEXT,
    "hrVerifiedById" TEXT,
    "reviewComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttendanceRegularization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceMonthLock" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "lockedById" TEXT,
    "lockedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttendanceMonthLock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryComponent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "SalaryComponentType" NOT NULL,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "isSsfApplicable" BOOLEAN NOT NULL DEFAULT false,
    "isBasicComponent" BOOLEAN NOT NULL DEFAULT false,
    "isRecurring" BOOLEAN NOT NULL DEFAULT true,
    "calculationMethod" "CalculationMethod" NOT NULL DEFAULT 'FIXED',
    "defaultValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "effectiveFrom" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeSalaryComponent" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL DEFAULT 0,
    "percentage" DOUBLE PRECISION,
    "effectiveFrom" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeSalaryComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollRun" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "totalEmployees" INTEGER NOT NULL DEFAULT 0,
    "totalGrossMinor" INTEGER NOT NULL DEFAULT 0,
    "totalEmployeeSsfMinor" INTEGER NOT NULL DEFAULT 0,
    "totalEmployerSsfMinor" INTEGER NOT NULL DEFAULT 0,
    "totalTaxMinor" INTEGER NOT NULL DEFAULT 0,
    "totalNetMinor" INTEGER NOT NULL DEFAULT 0,
    "hrVerifiedById" TEXT,
    "hrVerifiedAt" TIMESTAMP(3),
    "financeApprovedById" TEXT,
    "financeApprovedAt" TIMESTAMP(3),
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payslip" (
    "id" TEXT NOT NULL,
    "payrollRunId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "workingDays" INTEGER NOT NULL,
    "presentDays" DOUBLE PRECISION NOT NULL,
    "paidLeaveDays" DOUBLE PRECISION NOT NULL,
    "unpaidLeaveDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overtimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "basicSalaryMinor" INTEGER NOT NULL,
    "allowancesMinor" INTEGER NOT NULL DEFAULT 0,
    "overtimePayMinor" INTEGER NOT NULL DEFAULT 0,
    "bonusMinor" INTEGER NOT NULL DEFAULT 0,
    "grossSalaryMinor" INTEGER NOT NULL,
    "employeePfMinor" INTEGER NOT NULL DEFAULT 0,
    "employeeSstMinor" INTEGER NOT NULL DEFAULT 0,
    "employeeSsfMinor" INTEGER NOT NULL DEFAULT 0,
    "employerPfMinor" INTEGER NOT NULL DEFAULT 0,
    "employerGratuityMinor" INTEGER NOT NULL DEFAULT 0,
    "employerInsuranceMinor" INTEGER NOT NULL DEFAULT 0,
    "employerSstMinor" INTEGER NOT NULL DEFAULT 0,
    "employerSsfMinor" INTEGER NOT NULL DEFAULT 0,
    "incomeTaxMinor" INTEGER NOT NULL DEFAULT 0,
    "loanDeductionMinor" INTEGER NOT NULL DEFAULT 0,
    "advanceDeductionMinor" INTEGER NOT NULL DEFAULT 0,
    "otherDeductionMinor" INTEGER NOT NULL DEFAULT 0,
    "totalDeductionsMinor" INTEGER NOT NULL,
    "netSalaryMinor" INTEGER NOT NULL,
    "earningsBreakdown" JSONB,
    "deductionsBreakdown" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payslip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceCycle" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "PerformanceCycleStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceCycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeGoalKpi" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "weightagePercent" INTEGER NOT NULL DEFAULT 25,
    "targetMetric" TEXT,
    "selfScore" DOUBLE PRECISION,
    "managerScore" DOUBLE PRECISION,
    "status" "GoalStatus" NOT NULL DEFAULT 'ON_TRACK',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeGoalKpi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceAppraisal" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "stage" "AppraisalStage" NOT NULL DEFAULT 'SELF_EVALUATION',
    "selfRating" DOUBLE PRECISION,
    "selfComments" TEXT,
    "managerRating" DOUBLE PRECISION,
    "managerComments" TEXT,
    "deptHeadComments" TEXT,
    "hrComments" TEXT,
    "finalRating" DOUBLE PRECISION,
    "recommendedIncrementPercent" DOUBLE PRECISION,
    "recommendedPromotionTitle" TEXT,
    "trainingRecommendations" TEXT,
    "managementApprovedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceAppraisal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyNotice" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "publishedById" TEXT NOT NULL,
    "expiresAt" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompanyNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HrRequest" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "type" "HrRequestType" NOT NULL,
    "subject" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "requestedAmountMinor" INTEGER,
    "installmentMonths" INTEGER,
    "status" "HrRequestStatus" NOT NULL DEFAULT 'PENDING',
    "managerApprovedById" TEXT,
    "hrApprovedById" TEXT,
    "reviewComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HrRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeparationRequest" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "separationType" "SeparationType" NOT NULL,
    "reason" TEXT NOT NULL,
    "legalGroundsDocumentation" TEXT,
    "initiatedById" TEXT NOT NULL,
    "submittedDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestedLastWorkingDate" DATE NOT NULL,
    "approvedLastWorkingDate" DATE,
    "requiredNoticeDays" INTEGER NOT NULL DEFAULT 30,
    "noticeServedDays" INTEGER NOT NULL DEFAULT 30,
    "noticeShortfallDays" INTEGER NOT NULL DEFAULT 0,
    "status" "SeparationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "deptReviewedById" TEXT,
    "hrReviewedById" TEXT,
    "managementApprovedById" TEXT,
    "reviewComment" TEXT,
    "handoverCompleted" BOOLEAN NOT NULL DEFAULT false,
    "assetCleared" BOOLEAN NOT NULL DEFAULT false,
    "outstandingLoanMinor" INTEGER NOT NULL DEFAULT 0,
    "unusedLeaveDays" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unusedLeaveEncashmentMinor" INTEGER NOT NULL DEFAULT 0,
    "finalSalaryMinor" INTEGER NOT NULL DEFAULT 0,
    "gratuitySsfReconcileMinor" INTEGER NOT NULL DEFAULT 0,
    "noticeDeductionMinor" INTEGER NOT NULL DEFAULT 0,
    "netSettlementMinor" INTEGER NOT NULL DEFAULT 0,
    "settlementDueDate" DATE,
    "settledAt" TIMESTAMP(3),
    "experienceLetterIssued" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeparationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrganizationGroup_code_key" ON "OrganizationGroup"("code");

-- CreateIndex
CREATE INDEX "CompanyBranch_organizationId_idx" ON "CompanyBranch"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "CompanyBranch_organizationId_code_key" ON "CompanyBranch"("organizationId", "code");

-- CreateIndex
CREATE INDEX "Designation_organizationId_idx" ON "Designation"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Designation_organizationId_code_key" ON "Designation"("organizationId", "code");

-- CreateIndex
CREATE INDEX "EmployeeEducation_employeeId_idx" ON "EmployeeEducation"("employeeId");

-- CreateIndex
CREATE INDEX "EmployeeExperience_employeeId_idx" ON "EmployeeExperience"("employeeId");

-- CreateIndex
CREATE INDEX "ManpowerRequest_organizationId_status_idx" ON "ManpowerRequest"("organizationId", "status");

-- CreateIndex
CREATE INDEX "JobVacancy_organizationId_status_idx" ON "JobVacancy"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "JobVacancy_organizationId_code_key" ON "JobVacancy"("organizationId", "code");

-- CreateIndex
CREATE INDEX "CandidateApplication_vacancyId_stage_idx" ON "CandidateApplication"("vacancyId", "stage");

-- CreateIndex
CREATE INDEX "LeaveEncashmentRequest_employeeId_year_idx" ON "LeaveEncashmentRequest"("employeeId", "year");

-- CreateIndex
CREATE INDEX "WorkShift_organizationId_idx" ON "WorkShift"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkShift_organizationId_code_key" ON "WorkShift"("organizationId", "code");

-- CreateIndex
CREATE INDEX "AttendanceRegularization_employeeId_status_idx" ON "AttendanceRegularization"("employeeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceMonthLock_organizationId_year_month_key" ON "AttendanceMonthLock"("organizationId", "year", "month");

-- CreateIndex
CREATE INDEX "SalaryComponent_organizationId_idx" ON "SalaryComponent"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryComponent_organizationId_code_key" ON "SalaryComponent"("organizationId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeSalaryComponent_employeeId_componentId_key" ON "EmployeeSalaryComponent"("employeeId", "componentId");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollRun_organizationId_year_month_key" ON "PayrollRun"("organizationId", "year", "month");

-- CreateIndex
CREATE INDEX "Payslip_employeeId_year_month_idx" ON "Payslip"("employeeId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_payrollRunId_employeeId_key" ON "Payslip"("payrollRunId", "employeeId");

-- CreateIndex
CREATE INDEX "PerformanceCycle_organizationId_idx" ON "PerformanceCycle"("organizationId");

-- CreateIndex
CREATE INDEX "EmployeeGoalKpi_cycleId_employeeId_idx" ON "EmployeeGoalKpi"("cycleId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "PerformanceAppraisal_cycleId_employeeId_key" ON "PerformanceAppraisal"("cycleId", "employeeId");

-- CreateIndex
CREATE INDEX "CompanyNotice_organizationId_createdAt_idx" ON "CompanyNotice"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "HrRequest_employeeId_status_idx" ON "HrRequest"("employeeId", "status");

-- CreateIndex
CREATE INDEX "SeparationRequest_employeeId_status_idx" ON "SeparationRequest"("employeeId", "status");

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "OrganizationGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyBranch" ADD CONSTRAINT "CompanyBranch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Designation" ADD CONSTRAINT "Designation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "Designation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "CompanyBranch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeEducation" ADD CONSTRAINT "EmployeeEducation_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeExperience" ADD CONSTRAINT "EmployeeExperience_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManpowerRequest" ADD CONSTRAINT "ManpowerRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManpowerRequest" ADD CONSTRAINT "ManpowerRequest_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManpowerRequest" ADD CONSTRAINT "ManpowerRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobVacancy" ADD CONSTRAINT "JobVacancy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobVacancy" ADD CONSTRAINT "JobVacancy_manpowerRequestId_fkey" FOREIGN KEY ("manpowerRequestId") REFERENCES "ManpowerRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobVacancy" ADD CONSTRAINT "JobVacancy_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateApplication" ADD CONSTRAINT "CandidateApplication_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "JobVacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveEncashmentRequest" ADD CONSTRAINT "LeaveEncashmentRequest_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveEncashmentRequest" ADD CONSTRAINT "LeaveEncashmentRequest_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkShift" ADD CONSTRAINT "WorkShift_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceLog" ADD CONSTRAINT "AttendanceLog_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "WorkShift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceRegularization" ADD CONSTRAINT "AttendanceRegularization_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceMonthLock" ADD CONSTRAINT "AttendanceMonthLock_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryComponent" ADD CONSTRAINT "SalaryComponent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryComponent" ADD CONSTRAINT "EmployeeSalaryComponent_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryComponent" ADD CONSTRAINT "EmployeeSalaryComponent_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "SalaryComponent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceCycle" ADD CONSTRAINT "PerformanceCycle_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeGoalKpi" ADD CONSTRAINT "EmployeeGoalKpi_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "PerformanceCycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeGoalKpi" ADD CONSTRAINT "EmployeeGoalKpi_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceAppraisal" ADD CONSTRAINT "PerformanceAppraisal_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "PerformanceCycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceAppraisal" ADD CONSTRAINT "PerformanceAppraisal_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyNotice" ADD CONSTRAINT "CompanyNotice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyNotice" ADD CONSTRAINT "CompanyNotice_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HrRequest" ADD CONSTRAINT "HrRequest_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeparationRequest" ADD CONSTRAINT "SeparationRequest_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "EmployeeProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
