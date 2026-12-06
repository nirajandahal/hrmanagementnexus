import { MaritalStatus } from "@prisma/client";

export interface SsfRatesConfig {
  employeePfPercent: number; // 10%
  employeeSstPercent: number; // 1% (or part of 11% employee contribution)
  employerPfPercent: number; // 10%
  employerGratuityPct: number; // 8.33%
  employerInsurancePct: number; // 1.67%
  employerSstPct: number; // 1% (optional employer SST tracking)
}

export const NEPAL_DEFAULT_SSF_RATES: SsfRatesConfig = {
  employeePfPercent: 10.0,
  employeeSstPercent: 1.0,
  employerPfPercent: 10.0,
  employerGratuityPct: 8.33,
  employerInsurancePct: 1.67,
  employerSstPct: 1.0,
};

export interface SsfCalculationResult {
  applicableBasicMinor: number;
  employeePfMinor: number;
  employeeSstMinor: number;
  employeeSsfMinor: number; // 11%
  employerPfMinor: number;
  employerGratuityMinor: number;
  employerInsuranceMinor: number;
  employerSstMinor: number;
  employerSsfMinor: number; // 20% (10% PF + 8.33% Gratuity + 1.67% Insurance)
  totalSsfContributionMinor: number; // 31%
}

export function calculateNepalSsf(
  applicableBasicMinor: number,
  ssfEnrolled: boolean,
  rates: SsfRatesConfig = NEPAL_DEFAULT_SSF_RATES
): SsfCalculationResult {
  if (!ssfEnrolled || applicableBasicMinor <= 0) {
    return {
      applicableBasicMinor: 0,
      employeePfMinor: 0,
      employeeSstMinor: 0,
      employeeSsfMinor: 0,
      employerPfMinor: 0,
      employerGratuityMinor: 0,
      employerInsuranceMinor: 0,
      employerSstMinor: 0,
      employerSsfMinor: 0,
      totalSsfContributionMinor: 0,
    };
  }

  const employeePfMinor = Math.round((applicableBasicMinor * rates.employeePfPercent) / 100);
  const employeeSstMinor = Math.round((applicableBasicMinor * rates.employeeSstPercent) / 100);
  const employeeSsfMinor = employeePfMinor + employeeSstMinor; // 11%

  const employerPfMinor = Math.round((applicableBasicMinor * rates.employerPfPercent) / 100);
  const employerGratuityMinor = Math.round((applicableBasicMinor * rates.employerGratuityPct) / 100);
  const employerInsuranceMinor = Math.round((applicableBasicMinor * rates.employerInsurancePct) / 100);
  const employerSstMinor = Math.round((applicableBasicMinor * rates.employerSstPct) / 100);

  // Statutory 20% employer SSF = 10% PF + 8.33% Gratuity + 1.67% Insurance
  const employerSsfMinor = employerPfMinor + employerGratuityMinor + employerInsuranceMinor;

  return {
    applicableBasicMinor,
    employeePfMinor,
    employeeSstMinor,
    employeeSsfMinor,
    employerPfMinor,
    employerGratuityMinor,
    employerInsuranceMinor,
    employerSstMinor,
    employerSsfMinor,
    totalSsfContributionMinor: employeeSsfMinor + employerSsfMinor,
  };
}

/**
 * Overtime payment under Nepal Labour Act 2074:
 * 1.5x basic hourly remuneration.
 */
export function calculateOvertimePayMinor(
  monthlyBasicMinor: number,
  overtimeMinutes: number,
  multiplier = 1.5
): number {
  if (monthlyBasicMinor <= 0 || overtimeMinutes <= 0) return 0;
  // Standard monthly hours basis: 30 days * 8 hrs = 240 hrs = 14,400 mins (or 26*8)
  const perMinuteBasic = monthlyBasicMinor / (26 * 8 * 60);
  return Math.round(perMinuteBasic * overtimeMinutes * multiplier);
}

/**
 * Nepal Income Tax progressive annual slab estimation (in paisa/minor units).
 * Standard slabs (NPR):
 *   Single:  0–500,000 (1% SST if not SSF, 0% if SSF), next 200k @ 10%, next 300k @ 20%, next 1M @ 30%, >2M @ 36%
 *   Married: 0–600,000 (1% SST if not SSF, 0% if SSF), next 200k @ 10%, next 300k @ 20%, next 900k @ 30%, >2M @ 36%
 */
export function calculateMonthlyNepalIncomeTaxMinor(params: {
  monthlyTaxableGrossMinor: number;
  monthlyEmployeeSsfMinor: number;
  maritalStatus: MaritalStatus | null;
  ssfEnrolled: boolean;
}): number {
  const annualGross = params.monthlyTaxableGrossMinor * 12;
  const annualSsfDeduction = params.monthlyEmployeeSsfMinor * 12;
  const taxableAnnual = Math.max(0, annualGross - annualSsfDeduction);

  if (taxableAnnual <= 0) return 0;

  const isMarried = params.maritalStatus === MaritalStatus.MARRIED;
  const firstSlabLimit = (isMarried ? 600_000 : 500_000) * 100; // minor units (paisa)
  const secondSlabWidth = 200_000 * 100;
  const thirdSlabWidth = 300_000 * 100;
  const fourthSlabLimit = 2_000_000 * 100;
  const fourthSlabWidth = Math.max(
    0,
    fourthSlabLimit - (firstSlabLimit + secondSlabWidth + thirdSlabWidth)
  );

  let remaining = taxableAnnual;
  let annualTax = 0;

  // Slab 1: 1% SST (exempt for SSF-enrolled contributors)
  const s1 = Math.min(remaining, firstSlabLimit);
  if (!params.ssfEnrolled) {
    annualTax += s1 * 0.01;
  }
  remaining -= s1;

  // Slab 2: 10%
  if (remaining > 0) {
    const s2 = Math.min(remaining, secondSlabWidth);
    annualTax += s2 * 0.1;
    remaining -= s2;
  }

  // Slab 3: 20%
  if (remaining > 0) {
    const s3 = Math.min(remaining, thirdSlabWidth);
    annualTax += s3 * 0.2;
    remaining -= s3;
  }

  // Slab 4: 30%
  if (remaining > 0) {
    const s4 = Math.min(remaining, fourthSlabWidth);
    annualTax += s4 * 0.3;
    remaining -= s4;
  }

  // Slab 5: 36% (above 2M)
  if (remaining > 0) {
    annualTax += remaining * 0.36;
  }

  return Math.round(annualTax / 12);
}
