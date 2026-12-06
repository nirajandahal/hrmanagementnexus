import {
  AppraisalStage,
  AttendanceSource,
  AttendanceStatus,
  CalculationMethod,
  CandidateStage,
  ContractCategory,
  DocumentCategory,
  EmploymentStatus,
  Gender,
  GoalStatus,
  HrRequestStatus,
  HrRequestType,
  LeaveRequestStatus,
  ManpowerStatus,
  MaritalStatus,
  PayrollStatus,
  PerformanceCycleStatus,
  PrismaClient,
  RegularizationStatus,
  Role,
  SalaryComponentType,
  SeparationStatus,
  SeparationType,
  VacancyStatus,
  WorkMode,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs/promises";
import path from "node:path";
import {
  calculateMonthlyNepalIncomeTaxMinor,
  calculateNepalSsf,
} from "../src/modules/payroll/nepal-payroll";

const prisma = new PrismaClient();

function utcDate(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day, 0, 0, 0, 0));
}

function toUtcDateOnly(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

function addUtcDays(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

async function createSamplePdf(storageKey: string, title: string, employeeName: string) {
  const uploadDir = path.resolve(process.cwd(), process.env.LOCAL_UPLOAD_DIR || "./storage/uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  const filePath = path.join(uploadDir, path.basename(storageKey));

  const content = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 120 >>
stream
BT /F1 16 Tf 72 720 Td (Nexus HRMS - ${title}) Tj 0 -28 Td /F1 12 Tf (Employee: ${employeeName}) Tj ET
endstream
endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000412 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
480
%%EOF`;

  await fs.writeFile(filePath, content, "utf-8");
  return Buffer.byteLength(content, "utf-8");
}

async function main() {
  console.log("Seeding Nexus HRMS (Multi-Company + Nepal Labour Act 2074 & SSF)...");

  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const today = toUtcDateOnly(now);

  // Clean in reverse dependency order
  await prisma.separationRequest.deleteMany();
  await prisma.hrRequest.deleteMany();
  await prisma.companyNotice.deleteMany();
  await prisma.performanceAppraisal.deleteMany();
  await prisma.employeeGoalKpi.deleteMany();
  await prisma.performanceCycle.deleteMany();
  await prisma.payslip.deleteMany();
  await prisma.payrollRun.deleteMany();
  await prisma.employeeSalaryComponent.deleteMany();
  await prisma.salaryComponent.deleteMany();
  await prisma.attendanceMonthLock.deleteMany();
  await prisma.attendanceRegularization.deleteMany();
  await prisma.attendanceLog.deleteMany();
  await prisma.workShift.deleteMany();
  await prisma.leaveEncashmentRequest.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.leaveBalance.deleteMany();
  await prisma.publicHoliday.deleteMany();
  await prisma.leaveType.deleteMany();
  await prisma.candidateApplication.deleteMany();
  await prisma.jobVacancy.deleteMany();
  await prisma.manpowerRequest.deleteMany();
  await prisma.employeeEducation.deleteMany();
  await prisma.employeeExperience.deleteMany();
  await prisma.document.deleteMany();
  await prisma.employeeProfile.deleteMany();
  await prisma.designation.deleteMany();
  await prisma.department.deleteMany();
  await prisma.companyBranch.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.organizationGroup.deleteMany();

  // 1. Parent Organization Group & Subsidiaries (Module 1)
  const group = await prisma.organizationGroup.create({
    data: {
      name: "Himalayan Business Group",
      code: "HBG",
      description: "Multi-company financial services and technology holding group.",
    },
  });

  const org = await prisma.organization.create({
    data: {
      groupId: group.id,
      name: "Himalayan Reinsurance Ltd.",
      slug: "himalayan-re",
      currency: "NPR",
      timezone: "Asia/Kathmandu",
      panVatNumber: "609812345",
      ssfEmployerNumber: "SSF-NP-2079-001",
      registrationNumber: "REG-KTM-1042",
      address: "Thapathali, Kathmandu, Nepal",
      phone: "+977-1-5340100",
      email: "people@himalayanre.com.np",
      weeklyHolidayDay: 6, // Saturday (Nepal)
      isPrimary: true,
    },
  });

  // Additional Subsidiaries under same group
  const capserv = await prisma.organization.create({
    data: {
      groupId: group.id,
      name: "Himalayan Capserv Ltd.",
      slug: "himalayan-capserv",
      currency: "NPR",
      timezone: "Asia/Kathmandu",
      panVatNumber: "609812888",
      ssfEmployerNumber: "SSF-NP-2080-014",
      address: "Durbar Marg, Kathmandu, Nepal",
      weeklyHolidayDay: 6,
    },
  });

  const himalPay = await prisma.organization.create({
    data: {
      groupId: group.id,
      name: "Himal Pay Pvt. Ltd.",
      slug: "himal-pay",
      currency: "NPR",
      timezone: "Asia/Kathmandu",
      panVatNumber: "609899111",
      ssfEmployerNumber: "SSF-NP-2081-029",
      address: "Lalitpur, Pulchowk, Nepal",
      weeklyHolidayDay: 6,
    },
  });

  // Seed basic departments & shifts for subsidiaries too
  for (const sub of [capserv, himalPay]) {
    await prisma.companyBranch.create({
      data: {
        organizationId: sub.id,
        name: "Head Office",
        code: "HO",
        city: "Kathmandu",
        isHeadOffice: true,
      },
    });
    await prisma.department.create({
      data: {
        organizationId: sub.id,
        name: "Operations",
        code: "OPS",
        description: "Subsidiary core operations.",
      },
    });
    await prisma.workShift.create({
      data: {
        organizationId: sub.id,
        name: "Standard Day Shift",
        code: "STD-DAY",
        isDefault: true,
      },
    });
  }

  // Branches & Designations for primary company
  const [ktmBranch, pkrBranch] = await Promise.all([
    prisma.companyBranch.create({
      data: {
        organizationId: org.id,
        name: "Kathmandu Head Office",
        code: "KTM-HO",
        city: "Kathmandu",
        address: "Thapathali Trade Tower",
        isHeadOffice: true,
      },
    }),
    prisma.companyBranch.create({
      data: {
        organizationId: org.id,
        name: "Pokhara Regional Office",
        code: "PKR-01",
        city: "Pokhara",
        address: "Lakeside Road, Pokhara",
      },
    }),
  ]);

  await prisma.designation.createMany({
    data: [
      { organizationId: org.id, title: "VP of People Operations", code: "VP-HR", level: 1 },
      { organizationId: org.id, title: "Engineering Manager", code: "ENG-MGR", level: 2 },
      { organizationId: org.id, title: "Head of Product Design", code: "DES-HEAD", level: 2 },
      { organizationId: org.id, title: "Senior Full-Stack Engineer", code: "SR-SWE", level: 3 },
      { organizationId: org.id, title: "Financial Analyst", code: "FIN-ANL", level: 4 },
    ],
  });

  // 2. Departments
  const [engDept, hrDept, designDept, financeDept] = await Promise.all([
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: "Engineering",
        code: "ENG",
        description: "Core product engineering, platform infrastructure, and QA.",
      },
    }),
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: "People & HR",
        code: "HR",
        description: "Talent acquisition, people operations, and compliance.",
      },
    }),
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: "Product & Design",
        code: "DES",
        description: "Product management, UX research, and interface design.",
      },
    }),
    prisma.department.create({
      data: {
        organizationId: org.id,
        name: "Finance & Operations",
        code: "FIN",
        description: "Corporate finance, payroll, SSF, and tax compliance.",
      },
    }),
  ]);

  // Work Shift (Nepal Labour Act 2074)
  const defaultShift = await prisma.workShift.create({
    data: {
      organizationId: org.id,
      name: "Standard Day Shift (Labour Act 2074)",
      code: "STD-DAY",
      startTime: "09:00",
      endTime: "17:30",
      breakMinutes: 30,
      graceLateMinutes: 15,
      normalDailyMinutes: 480,
      maxWeeklyMinutes: 2880,
      maxDailyOvertimeMinutes: 240,
      maxWeeklyOvertimeMinutes: 1440,
      overtimeMultiplier: 1.5,
      isDefault: true,
    },
  });

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 3. Users & Employee Profiles
  const hrUser = await prisma.user.create({
    data: {
      name: "Elena Rostova",
      email: "hr@nexushrms.com",
      passwordHash,
      role: Role.SUPER_ADMIN,
      isActive: true,
    },
  });

  const elena = await prisma.employeeProfile.create({
    data: {
      organizationId: org.id,
      userId: hrUser.id,
      employeeCode: "EMP-001",
      fullName: "Elena Rostova",
      email: "hr@nexushrms.com",
      phone: "+977 9801000001",
      emergencyContact: "Viktor Rostov (+977 9801000099)",
      emergencyContactRelation: "Spouse",
      departmentId: hrDept.id,
      branchId: ktmBranch.id,
      designation: "VP of People Operations",
      joiningDate: utcDate(2022, 1, 14),
      dateOfBirth: utcDate(1989, 4, 12),
      gender: Gender.FEMALE,
      maritalStatus: MaritalStatus.MARRIED,
      citizenshipNumber: "27-01-75-01234",
      citizenshipIssuedDistrict: "Kathmandu",
      panNumber: "104556789",
      currentAddress: "Sanepa, Lalitpur",
      permanentAddress: "Kathmandu-3, Bagmati",
      contractCategory: ContractCategory.PERMANENT,
      bankName: "Nabil Bank Ltd.",
      bankBranch: "Thapathali",
      bankAccountNumber: "0011002200331",
      ssfNumber: "SSF-EMP-000101",
      ssfEnrolled: true,
      status: EmploymentStatus.ACTIVE,
      workLocation: "Kathmandu Head Office",
      baseSalaryMinor: 16500000, // NPR 165,000/mo or annual metadata
      currency: "NPR",
    },
  });

  const marcusUser = await prisma.user.create({
    data: {
      name: "Marcus Chen",
      email: "manager@nexushrms.com",
      passwordHash,
      role: Role.MANAGER,
      isActive: true,
    },
  });

  const marcus = await prisma.employeeProfile.create({
    data: {
      organizationId: org.id,
      userId: marcusUser.id,
      employeeCode: "EMP-002",
      fullName: "Marcus Chen",
      email: "manager@nexushrms.com",
      phone: "+977 9801000002",
      emergencyContact: "Linda Chen (+977 9801000082)",
      emergencyContactRelation: "Spouse",
      departmentId: engDept.id,
      branchId: ktmBranch.id,
      designation: "Engineering Manager",
      managerId: elena.id,
      joiningDate: utcDate(2022, 5, 2),
      dateOfBirth: utcDate(1990, 8, 20),
      gender: Gender.MALE,
      maritalStatus: MaritalStatus.MARRIED,
      citizenshipNumber: "27-01-76-04567",
      citizenshipIssuedDistrict: "Kathmandu",
      panNumber: "105556781",
      currentAddress: "Jhamsikhel, Lalitpur",
      contractCategory: ContractCategory.PERMANENT,
      bankName: "Global IME Bank",
      bankBranch: "Kantipath",
      bankAccountNumber: "0022003300442",
      ssfNumber: "SSF-EMP-000102",
      ssfEnrolled: true,
      status: EmploymentStatus.ACTIVE,
      workLocation: "Kathmandu Head Office",
      baseSalaryMinor: 14800000,
      currency: "NPR",
    },
  });

  const priyaUser = await prisma.user.create({
    data: {
      name: "Priya Patel",
      email: "priya.patel@nexushrms.com",
      passwordHash,
      role: Role.MANAGER,
      isActive: true,
    },
  });

  const priya = await prisma.employeeProfile.create({
    data: {
      organizationId: org.id,
      userId: priyaUser.id,
      employeeCode: "EMP-003",
      fullName: "Priya Patel",
      email: "priya.patel@nexushrms.com",
      phone: "+977 9801000003",
      emergencyContact: "Rohan Patel (+977 9801000073)",
      emergencyContactRelation: "Sibling",
      departmentId: designDept.id,
      branchId: pkrBranch.id,
      designation: "Head of Product Design",
      managerId: elena.id,
      joiningDate: utcDate(2023, 0, 9),
      gender: Gender.FEMALE,
      maritalStatus: MaritalStatus.SINGLE,
      panNumber: "106556782",
      bankName: "NIC Asia Bank",
      bankBranch: "Pokhara",
      bankAccountNumber: "0033004400553",
      ssfNumber: "SSF-EMP-000103",
      ssfEnrolled: true,
      status: EmploymentStatus.ACTIVE,
      workLocation: "Pokhara Regional Office",
      baseSalaryMinor: 13000000,
      currency: "NPR",
    },
  });

  const employeeSpecs = [
    {
      employeeCode: "EMP-004",
      fullName: "Jordan Taylor",
      email: "employee@nexushrms.com",
      phone: "+977 9801000004",
      emergencyContact: "Morgan Taylor (+977 9801000064)",
      departmentId: engDept.id,
      branchId: ktmBranch.id,
      designation: "Senior Full-Stack Engineer",
      managerId: marcus.id,
      joiningDate: utcDate(2023, 3, 17),
      gender: Gender.MALE,
      maritalStatus: MaritalStatus.SINGLE,
      citizenshipNumber: "27-02-77-08911",
      citizenshipIssuedDistrict: "Lalitpur",
      panNumber: "107556784",
      bankName: "Nabil Bank Ltd.",
      bankBranch: "Thapathali",
      bankAccountNumber: "0044005500664",
      ssfNumber: "SSF-EMP-000104",
      status: EmploymentStatus.ACTIVE,
      workLocation: "Kathmandu Head Office",
      baseSalaryMinor: 11500000,
    },
    {
      employeeCode: "EMP-005",
      fullName: "Alex Rivera",
      email: "alex.rivera@nexushrms.com",
      phone: "+977 9801000005",
      emergencyContact: "Carmen Rivera (+977 9801000055)",
      departmentId: engDept.id,
      branchId: ktmBranch.id,
      designation: "Frontend Platform Engineer",
      managerId: marcus.id,
      joiningDate: utcDate(2024, 1, 5),
      gender: Gender.MALE,
      maritalStatus: MaritalStatus.SINGLE,
      panNumber: "108556785",
      bankName: "Sanima Bank",
      bankBranch: "Naxal",
      bankAccountNumber: "0055006600775",
      ssfNumber: "SSF-EMP-000105",
      status: EmploymentStatus.ACTIVE,
      workLocation: "Kathmandu Head Office",
      baseSalaryMinor: 9500000,
    },
    {
      employeeCode: "EMP-006",
      fullName: "Maya Lin",
      email: "maya.lin@nexushrms.com",
      phone: "+977 9801000006",
      emergencyContact: "Wei Lin (+977 9801000046)",
      departmentId: designDept.id,
      branchId: ktmBranch.id,
      designation: "Senior Product Designer",
      managerId: priya.id,
      joiningDate: utcDate(2023, 8, 12),
      gender: Gender.FEMALE,
      maritalStatus: MaritalStatus.MARRIED,
      panNumber: "109556786",
      bankName: "Nabil Bank Ltd.",
      bankBranch: "Pulchowk",
      bankAccountNumber: "0066007700886",
      ssfNumber: "SSF-EMP-000106",
      status: EmploymentStatus.ACTIVE,
      workLocation: "Kathmandu Head Office",
      baseSalaryMinor: 9800000,
    },
    {
      employeeCode: "EMP-007",
      fullName: "David Kim",
      email: "david.kim@nexushrms.com",
      phone: "+977 9801000007",
      emergencyContact: "Grace Kim (+977 9801000037)",
      departmentId: financeDept.id,
      branchId: ktmBranch.id,
      designation: "Senior Financial Analyst",
      managerId: elena.id,
      joiningDate: utcDate(2023, 6, 3),
      gender: Gender.MALE,
      maritalStatus: MaritalStatus.MARRIED,
      panNumber: "110556787",
      bankName: "Siddhartha Bank",
      bankBranch: "Hattisar",
      bankAccountNumber: "0077008800997",
      ssfNumber: "SSF-EMP-000107",
      status: EmploymentStatus.ON_LEAVE,
      workLocation: "Kathmandu Head Office",
      baseSalaryMinor: 9200000,
    },
    {
      employeeCode: "EMP-008",
      fullName: "Sophia Grant",
      email: "sophia.grant@nexushrms.com",
      phone: "+977 9801000008",
      emergencyContact: "Arthur Grant (+977 9801000028)",
      departmentId: engDept.id,
      branchId: pkrBranch.id,
      designation: "QA Automation Engineer",
      managerId: marcus.id,
      joiningDate: utcDate(2024, 4, 20),
      gender: Gender.FEMALE,
      maritalStatus: MaritalStatus.SINGLE,
      panNumber: "111556788",
      bankName: "NMB Bank",
      bankBranch: "Pokhara",
      bankAccountNumber: "0088009900108",
      ssfNumber: "SSF-EMP-000108",
      status: EmploymentStatus.ACTIVE,
      workLocation: "Pokhara Regional Office",
      baseSalaryMinor: 8800000,
    },
  ];

  const createdEmployees = [elena, marcus, priya];

  for (const spec of employeeSpecs) {
    const user = await prisma.user.create({
      data: {
        name: spec.fullName,
        email: spec.email,
        passwordHash,
        role: Role.EMPLOYEE,
        isActive: true,
      },
    });

    const emp = await prisma.employeeProfile.create({
      data: {
        organizationId: org.id,
        userId: user.id,
        employeeCode: spec.employeeCode,
        fullName: spec.fullName,
        email: spec.email,
        phone: spec.phone,
        emergencyContact: spec.emergencyContact,
        emergencyContactRelation: "Family",
        departmentId: spec.departmentId,
        branchId: spec.branchId,
        designation: spec.designation,
        managerId: spec.managerId,
        joiningDate: spec.joiningDate,
        gender: spec.gender,
        maritalStatus: spec.maritalStatus,
        citizenshipNumber: spec.citizenshipNumber ?? null,
        citizenshipIssuedDistrict: spec.citizenshipIssuedDistrict ?? null,
        panNumber: spec.panNumber,
        contractCategory: ContractCategory.PERMANENT,
        bankName: spec.bankName,
        bankBranch: spec.bankBranch,
        bankAccountNumber: spec.bankAccountNumber,
        ssfNumber: spec.ssfNumber,
        ssfEnrolled: true,
        status: spec.status,
        workLocation: spec.workLocation,
        baseSalaryMinor: spec.baseSalaryMinor,
        currency: "NPR",
      },
    });
    createdEmployees.push(emp);
  }

  const [jordan, alex, maya, david, sophia] = createdEmployees.slice(3);

  // Education & Experience for Jordan
  await prisma.employeeEducation.create({
    data: {
      employeeId: jordan.id,
      degree: "B.E. in Computer Engineering",
      institution: "Tribhuvan University (Pulchowk Campus)",
      fieldOfStudy: "Software Engineering",
      passedYear: 2020,
      grade: "Distinction",
    },
  });
  await prisma.employeeExperience.create({
    data: {
      employeeId: jordan.id,
      companyName: "CloudNepal Systems",
      jobTitle: "Software Engineer",
      startDate: utcDate(2020, 6, 1),
      endDate: utcDate(2023, 2, 15),
    },
  });

  // 4. Nepal Statutory Leave Types (Module 5)
  const [homeLeave, sickLeave, maternityLeave, paternityLeave, mourningLeave, substituteLeave] =
    await Promise.all([
      prisma.leaveType.create({
        data: {
          organizationId: org.id,
          name: "Home Leave",
          code: "HOME",
          description: "1 day per 20 days worked (~18 days/yr), accumulable up to 90 days.",
          defaultAnnualQuota: 18,
          isPaid: true,
          color: "#2563eb",
          maxAccumulationDays: 90,
          accrualPerDaysWorked: 20,
          allowHalfDay: true,
          allowCarryForward: true,
          allowEncashment: true,
        },
      }),
      prisma.leaveType.create({
        data: {
          organizationId: org.id,
          name: "Sick Leave",
          code: "SICK",
          description: "12 days annually under Labour Act 2074, accumulable up to 45 days.",
          defaultAnnualQuota: 12,
          isPaid: true,
          color: "#0d9488",
          maxAccumulationDays: 45,
          allowHalfDay: true,
          allowCarryForward: true,
          allowEncashment: false,
        },
      }),
      prisma.leaveType.create({
        data: {
          organizationId: org.id,
          name: "Maternity Leave",
          code: "MATERNITY",
          description: "14 weeks (98 days): 60 days paid + 38 days unpaid statutory provision.",
          defaultAnnualQuota: 98,
          isPaid: true,
          paidDaysCap: 60,
          genderRestriction: Gender.FEMALE,
          requiresHrApproval: true,
          allowHalfDay: false,
          color: "#ec4899",
        },
      }),
      prisma.leaveType.create({
        data: {
          organizationId: org.id,
          name: "Paternity Leave",
          code: "PATERNITY",
          description: "15 days paid paternity leave under Labour Act 2074.",
          defaultAnnualQuota: 15,
          isPaid: true,
          genderRestriction: Gender.MALE,
          requiresHrApproval: true,
          allowHalfDay: false,
          color: "#6366f1",
        },
      }),
      prisma.leaveType.create({
        data: {
          organizationId: org.id,
          name: "Mourning Leave",
          code: "MOURNING",
          description: "13 days statutory bereavement / mourning leave.",
          defaultAnnualQuota: 13,
          isPaid: true,
          allowHalfDay: false,
          color: "#475569",
        },
      }),
      prisma.leaveType.create({
        data: {
          organizationId: org.id,
          name: "Substitute Leave",
          code: "SUBSTITUTE",
          description: "Earned when working on weekly or public holidays.",
          defaultAnnualQuota: 4,
          isPaid: true,
          allowHalfDay: true,
          color: "#d97706",
        },
      }),
    ]);

  // 5. Public Holidays (13 statutory Nepal holidays incl. May Day)
  const holidaysData = [
    { name: "Prithvi Jayanti / National Unity Day", date: utcDate(currentYear, 0, 11) },
    { name: "Martyrs' Day", date: utcDate(currentYear, 0, 30) },
    { name: "Maha Shivaratri", date: utcDate(currentYear, 1, 15) },
    { name: "International Women's Day", date: utcDate(currentYear, 2, 8) },
    { name: "Nepali New Year", date: utcDate(currentYear, 3, 14) },
    { name: "International Workers' Day (May Day)", date: utcDate(currentYear, 4, 1) },
    { name: "Buddha Jayanti", date: utcDate(currentYear, 4, 12) },
    { name: "Republic Day", date: utcDate(currentYear, 4, 29) },
    { name: "Constitution Day", date: utcDate(currentYear, 8, 19) },
    { name: "Dashain (Fulpati - Nawami)", date: utcDate(currentYear, 9, 18) },
    { name: "Vijaya Dashami", date: utcDate(currentYear, 9, 20) },
    { name: "Laxmi Puja (Tihar)", date: utcDate(currentYear, 10, 8) },
    { name: "Bhai Tika", date: utcDate(currentYear, 10, 10) },
  ];

  for (const h of holidaysData) {
    await prisma.publicHoliday.create({
      data: {
        organizationId: org.id,
        name: h.name,
        date: h.date,
        year: currentYear,
        description: "Statutory Nepal Public Holiday",
        isRecurring: true,
      },
    });
  }

  // 6. Leave Balances
  const allLeaveTypes = [
    homeLeave,
    sickLeave,
    maternityLeave,
    paternityLeave,
    mourningLeave,
    substituteLeave,
  ];
  for (const emp of createdEmployees) {
    for (const lt of allLeaveTypes) {
      if (lt.genderRestriction && emp.gender && lt.genderRestriction !== emp.gender) continue;
      let used = 0;
      if (emp.id === david.id && lt.id === homeLeave.id) used = 5;
      if (emp.id === jordan.id && lt.id === homeLeave.id) used = 2;
      if (emp.id === alex.id && lt.id === sickLeave.id) used = 1;

      await prisma.leaveBalance.create({
        data: {
          employeeId: emp.id,
          leaveTypeId: lt.id,
          year: currentYear,
          allocated: lt.defaultAnnualQuota,
          carriedForward: lt.id === homeLeave.id ? 4 : 0,
          used,
          remaining: lt.defaultAnnualQuota + (lt.id === homeLeave.id ? 4 : 0) - used,
        },
      });
    }
  }

  // 7. Leave Requests
  const nextSundayOffset = ((7 - today.getUTCDay()) % 7) || 7;
  const upcomingSunday = addUtcDays(today, nextSundayOffset);

  await prisma.leaveRequest.create({
    data: {
      employeeId: jordan.id,
      leaveTypeId: homeLeave.id,
      startDate: upcomingSunday,
      endDate: addUtcDays(upcomingSunday, 2),
      businessDays: 3,
      reason: "Family visit to Chitwan — sprint tasks handed over to Alex.",
      status: LeaveRequestStatus.PENDING,
    },
  });

  await prisma.leaveRequest.create({
    data: {
      employeeId: alex.id,
      leaveTypeId: substituteLeave.id,
      startDate: addUtcDays(upcomingSunday, 3),
      endDate: addUtcDays(upcomingSunday, 3),
      businessDays: 0.5,
      isHalfDay: true,
      halfDaySession: "FIRST_HALF",
      reason: "Half-day bank & personal documentation errand.",
      status: LeaveRequestStatus.PENDING,
    },
  });

  await prisma.leaveRequest.create({
    data: {
      employeeId: maya.id,
      leaveTypeId: homeLeave.id,
      startDate: addUtcDays(upcomingSunday, 7),
      endDate: addUtcDays(upcomingSunday, 9),
      businessDays: 3,
      reason: "Attending Kathmandu Design Summit.",
      status: LeaveRequestStatus.PENDING,
    },
  });

  const davidLeaveStart = addUtcDays(today, -2);
  const davidLeaveEnd = addUtcDays(today, 2);
  await prisma.leaveRequest.create({
    data: {
      employeeId: david.id,
      leaveTypeId: homeLeave.id,
      startDate: davidLeaveStart,
      endDate: davidLeaveEnd,
      businessDays: 5,
      reason: "Annual home leave break.",
      status: LeaveRequestStatus.APPROVED,
      reviewedById: elena.id,
      reviewComment: "Approved. Enjoy your break!",
      reviewedAt: addUtcDays(today, -10),
    },
  });

  // 8. Attendance Logs (Past 10 working days + Today, excluding Saturday weekly holiday)
  for (let offset = 12; offset >= 1; offset--) {
    const day = addUtcDays(today, -offset);
    if (day.getUTCDay() === 6) continue; // Saturday weekly holiday

    for (const emp of createdEmployees) {
      if (emp.id === david.id && day >= davidLeaveStart && day <= davidLeaveEnd) {
        await prisma.attendanceLog.create({
          data: {
            employeeId: emp.id,
            shiftId: defaultShift.id,
            date: day,
            totalMinutes: 0,
            status: AttendanceStatus.ON_LEAVE,
            notes: "Approved Home Leave",
          },
        });
        continue;
      }

      const clockIn = new Date(
        Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 9, 5, 0)
      );
      const isHalfDay = emp.id === sophia.id && offset === 3;
      const overtimeMinutes = emp.id === jordan.id && offset === 2 ? 90 : 0;
      const totalMinutes = isHalfDay ? 225 : 480 + overtimeMinutes;
      const clockOut = new Date(clockIn.getTime() + (totalMinutes + 30) * 60 * 1000);

      await prisma.attendanceLog.create({
        data: {
          employeeId: emp.id,
          shiftId: defaultShift.id,
          date: day,
          clockIn,
          clockOut,
          breakMinutes: isHalfDay ? 0 : 30,
          totalMinutes,
          overtimeMinutes,
          status: isHalfDay ? AttendanceStatus.HALF_DAY : AttendanceStatus.PRESENT,
          source: AttendanceSource.WEB,
          workMode: WorkMode.OFFICE,
        },
      });
    }
  }

  // Today's check-ins (Jordan left un-clocked-in for live Clock In testing)
  const checkedInToday = [elena, marcus, priya, alex, maya, sophia];
  for (let i = 0; i < checkedInToday.length; i++) {
    const emp = checkedInToday[i];
    const clockIn = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 8, 50 + i * 5, 0)
    );
    await prisma.attendanceLog.create({
      data: {
        employeeId: emp.id,
        shiftId: defaultShift.id,
        date: today,
        clockIn,
        totalMinutes: 0,
        status: AttendanceStatus.PRESENT,
        source: AttendanceSource.WEB,
        workMode: i % 2 === 0 ? WorkMode.OFFICE : WorkMode.REMOTE,
      },
    });
  }

  // Sample Regularization request
  await prisma.attendanceRegularization.create({
    data: {
      employeeId: jordan.id,
      attendanceDate: addUtcDays(today, -4),
      requestedClockIn: new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 4, 9, 0, 0)
      ),
      requestedClockOut: new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 4, 18, 0, 0)
      ),
      workMode: WorkMode.REMOTE,
      reason: "Biometric sync delay while working from client site.",
      status: RegularizationStatus.PENDING,
    },
  });

  // 9. Salary Components & Previous Month Sample Payroll Run (Module 6)
  await prisma.salaryComponent.createMany({
    data: [
      {
        organizationId: org.id,
        name: "Basic Salary",
        code: "BASIC",
        type: SalaryComponentType.EARNING,
        isTaxable: true,
        isSsfApplicable: true,
        isBasicComponent: true,
        calculationMethod: CalculationMethod.PERCENT_OF_BASIC,
        defaultValue: 60,
      },
      {
        organizationId: org.id,
        name: "Dearness Allowance",
        code: "DA",
        type: SalaryComponentType.EARNING,
        isTaxable: true,
        isSsfApplicable: false,
        calculationMethod: CalculationMethod.PERCENT_OF_BASIC,
        defaultValue: 20,
      },
      {
        organizationId: org.id,
        name: "House Rent Allowance",
        code: "HRA",
        type: SalaryComponentType.EARNING,
        isTaxable: true,
        isSsfApplicable: false,
        calculationMethod: CalculationMethod.PERCENT_OF_BASIC,
        defaultValue: 20,
      },
      {
        organizationId: org.id,
        name: "Communication & Internet",
        code: "COMM",
        type: SalaryComponentType.EARNING,
        isTaxable: true,
        isSsfApplicable: false,
        calculationMethod: CalculationMethod.FIXED,
        defaultValue: 300000, // NPR 3,000
      },
    ],
  });

  const prevMonthDate = new Date(Date.UTC(currentYear, now.getUTCMonth() - 1, 1));
  const payYear = prevMonthDate.getUTCFullYear();
  const payMonth = prevMonthDate.getUTCMonth() + 1;

  const payrollRun = await prisma.payrollRun.create({
    data: {
      organizationId: org.id,
      year: payYear,
      month: payMonth,
      status: PayrollStatus.LOCKED,
      totalEmployees: createdEmployees.length,
      hrVerifiedById: elena.id,
      hrVerifiedAt: addUtcDays(today, -3),
      financeApprovedById: elena.id,
      financeApprovedAt: addUtcDays(today, -2),
      lockedAt: addUtcDays(today, -1),
    },
  });

  let runGross = 0;
  let runEmpSsf = 0;
  let runErSsf = 0;
  let runTax = 0;
  let runNet = 0;

  for (const emp of createdEmployees) {
    const monthlyPkg = Math.round(emp.baseSalaryMinor / 12) * 12 >= 1_200_000
      ? emp.baseSalaryMinor // treat seeded values as monthly NPR (e.g. 115,000 NPR = 11,500,000 paisa)
      : emp.baseSalaryMinor;
    const basicMinor = Math.round(monthlyPkg * 0.6);
    const allowancesMinor = monthlyPkg - basicMinor;
    const grossMinor = monthlyPkg;
    const ssf = calculateNepalSsf(basicMinor, emp.ssfEnrolled);
    const taxMinor = calculateMonthlyNepalIncomeTaxMinor({
      monthlyTaxableGrossMinor: grossMinor,
      monthlyEmployeeSsfMinor: ssf.employeeSsfMinor,
      maritalStatus: emp.maritalStatus,
      ssfEnrolled: emp.ssfEnrolled,
    });
    const totalDeductionsMinor = ssf.employeeSsfMinor + taxMinor;
    const netMinor = grossMinor - totalDeductionsMinor;

    runGross += grossMinor;
    runEmpSsf += ssf.employeeSsfMinor;
    runErSsf += ssf.employerSsfMinor;
    runTax += taxMinor;
    runNet += netMinor;

    await prisma.payslip.create({
      data: {
        payrollRunId: payrollRun.id,
        employeeId: emp.id,
        year: payYear,
        month: payMonth,
        workingDays: 26,
        presentDays: 25,
        paidLeaveDays: 1,
        overtimeMinutes: 0,
        basicSalaryMinor: basicMinor,
        allowancesMinor,
        overtimePayMinor: 0,
        bonusMinor: 0,
        grossSalaryMinor: grossMinor,
        employeePfMinor: ssf.employeePfMinor,
        employeeSstMinor: ssf.employeeSstMinor,
        employeeSsfMinor: ssf.employeeSsfMinor,
        employerPfMinor: ssf.employerPfMinor,
        employerGratuityMinor: ssf.employerGratuityMinor,
        employerInsuranceMinor: ssf.employerInsuranceMinor,
        employerSstMinor: ssf.employerSstMinor,
        employerSsfMinor: ssf.employerSsfMinor,
        incomeTaxMinor: taxMinor,
        totalDeductionsMinor,
        netSalaryMinor: netMinor,
      },
    });
  }

  await prisma.payrollRun.update({
    where: { id: payrollRun.id },
    data: {
      totalGrossMinor: runGross,
      totalEmployeeSsfMinor: runEmpSsf,
      totalEmployerSsfMinor: runErSsf,
      totalTaxMinor: runTax,
      totalNetMinor: runNet,
    },
  });

  // 10. Recruitment & Onboarding (Module 3)
  const mpReq = await prisma.manpowerRequest.create({
    data: {
      organizationId: org.id,
      departmentId: engDept.id,
      requestedById: marcus.id,
      designationTitle: "Backend Platform Engineer",
      headcount: 1,
      employmentCategory: ContractCategory.PERMANENT,
      justification: "Scale core settlement & SSF reporting APIs.",
      status: ManpowerStatus.APPROVED,
      deptHeadApprovedById: marcus.id,
      hrApprovedById: elena.id,
    },
  });

  const vacancy = await prisma.jobVacancy.create({
    data: {
      organizationId: org.id,
      manpowerRequestId: mpReq.id,
      departmentId: engDept.id,
      title: "Backend Platform Engineer",
      code: "JOB-2026-ENG01",
      employmentCategory: ContractCategory.PERMANENT,
      description: "Build resilient Node.js/PostgreSQL services with full Nepal compliance.",
      workingHoursDesc: "48 hours/week (8 hrs/day, 30-min rest break after 5 hrs)",
      probationMonths: 6,
      noticePeriodDays: 30,
      salaryMinMinor: 9000000,
      salaryMaxMinor: 12500000,
      status: VacancyStatus.OPEN,
    },
  });

  await prisma.candidateApplication.createMany({
    data: [
      {
        vacancyId: vacancy.id,
        fullName: "Aarav Shrestha",
        email: "aarav.shrestha@example.com",
        phone: "+977 9841001122",
        stage: CandidateStage.SELECTED,
        evaluationScore: 91,
        offerSalaryMinor: 11000000,
        probationMonths: 6,
        noticePeriodDays: 30,
      },
      {
        vacancyId: vacancy.id,
        fullName: "Sita Gurung",
        email: "sita.gurung@example.com",
        phone: "+977 9841003344",
        stage: CandidateStage.INTERVIEW,
        evaluationScore: 84,
      },
    ],
  });

  // 11. Performance Cycle, KPIs & Appraisals (Module 7)
  const perfCycle = await prisma.performanceCycle.create({
    data: {
      organizationId: org.id,
      title: `FY ${currentYear} Annual Performance Cycle`,
      startDate: utcDate(currentYear, 0, 1),
      endDate: utcDate(currentYear, 11, 31),
      status: PerformanceCycleStatus.ACTIVE,
    },
  });

  await prisma.employeeGoalKpi.createMany({
    data: [
      {
        cycleId: perfCycle.id,
        employeeId: jordan.id,
        title: "Deliver Core Payroll & SSF APIs",
        targetMetric: "100% automated SSF & tax accuracy",
        weightagePercent: 50,
        selfScore: 4.6,
        status: GoalStatus.ON_TRACK,
      },
      {
        cycleId: perfCycle.id,
        employeeId: alex.id,
        title: "Frontend Accessibility & Performance",
        targetMetric: "< 1.5s LCP across ESS portal",
        weightagePercent: 40,
        status: GoalStatus.ON_TRACK,
      },
    ],
  });

  for (const emp of createdEmployees) {
    await prisma.performanceAppraisal.create({
      data: {
        cycleId: perfCycle.id,
        employeeId: emp.id,
        stage:
          emp.id === jordan.id
            ? AppraisalStage.SELF_EVALUATION
            : AppraisalStage.MANAGER_REVIEW,
      },
    });
  }

  // 12. Company Notices & HR Requests (Module 8)
  await prisma.companyNotice.createMany({
    data: [
      {
        organizationId: org.id,
        title: "FY SSF 31% & Tax Statements Updated in ESS",
        content:
          "All active employees can now download monthly payslips and review their 11% + 20% SSF ledger directly inside the Self-Service (ESS) portal.",
        category: "PAYROLL",
        isPinned: true,
        publishedById: elena.id,
      },
      {
        organizationId: org.id,
        title: "Labour Act 2074 Shift & Overtime Guidelines",
        content:
          "Please remember to log your 30-minute rest break during continuous 5+ hour shifts and submit any missed-punch regularizations before month-end lock.",
        category: "POLICY",
        isPinned: false,
        publishedById: elena.id,
      },
    ],
  });

  await prisma.hrRequest.create({
    data: {
      employeeId: jordan.id,
      type: HrRequestType.SALARY_CERTIFICATE,
      subject: "Annual Salary & Tax Certificate for Bank Loan",
      details: "Need signed salary & PAN tax deduction certificate for home financing.",
      status: HrRequestStatus.PENDING,
    },
  });

  // 13. Sample Separation Case (Module 9 - Section 148 compliance demo)
  await prisma.separationRequest.create({
    data: {
      employeeId: sophia.id,
      separationType: SeparationType.VOLUNTARY_RESIGNATION,
      reason: "Relocating abroad for Master's degree program.",
      initiatedById: sophia.id,
      requestedLastWorkingDate: addUtcDays(today, 30),
      approvedLastWorkingDate: addUtcDays(today, 30),
      requiredNoticeDays: 30,
      noticeServedDays: 30,
      noticeShortfallDays: 0,
      unusedLeaveDays: 12,
      unusedLeaveEncashmentMinor: Math.round((sophia.baseSalaryMinor / 30) * 12),
      finalSalaryMinor: sophia.baseSalaryMinor,
      netSettlementMinor:
        sophia.baseSalaryMinor + Math.round((sophia.baseSalaryMinor / 30) * 12),
      settlementDueDate: addUtcDays(today, 45), // Last Working Day + 15 days (Section 148)
      status: SeparationStatus.DEPT_REVIEW,
    },
  });

  // 14. Sample Documents in Document Vault
  const doc1Key = `seed-${jordan.employeeCode}-offer-letter.pdf`;
  const doc1Size = await createSamplePdf(doc1Key, "Employment Offer Letter", jordan.fullName);
  await prisma.document.create({
    data: {
      employeeId: jordan.id,
      title: "Signed Employment Offer Letter",
      category: DocumentCategory.OFFER_LETTER,
      fileName: "Jordan_Taylor_Offer_Letter.pdf",
      mimeType: "application/pdf",
      sizeBytes: doc1Size,
      storageDriver: "local",
      storageKey: doc1Key,
      uploadedById: hrUser.id,
    },
  });

  const doc2Key = `seed-${jordan.employeeCode}-nda-contract.pdf`;
  const doc2Size = await createSamplePdf(doc2Key, "Employment Agreement (Labour Act)", jordan.fullName);
  await prisma.document.create({
    data: {
      employeeId: jordan.id,
      title: "Written Employment Agreement",
      category: DocumentCategory.CONTRACT,
      fileName: "Jordan_Taylor_Employment_Agreement.pdf",
      mimeType: "application/pdf",
      sizeBytes: doc2Size,
      storageDriver: "local",
      storageKey: doc2Key,
      uploadedById: hrUser.id,
    },
  });

  console.log("Seed completed successfully!");
  console.log("Demo accounts (password: Password123!):");
  console.log("  SUPER_ADMIN (HR): hr@nexushrms.com");
  console.log("  MANAGER:          manager@nexushrms.com");
  console.log("  EMPLOYEE:         employee@nexushrms.com");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
