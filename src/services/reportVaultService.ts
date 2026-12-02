/**
 * MedLens AI - Medical Report Vault Utility Service
 * Provides robust category resolution across the 10 standard laboratory categories,
 * multidimensional search and date filtering, sorting algorithms, and pagination slices.
 */

import type { MedicalReport, ReportCategory } from '../types/medical';
import { REPORT_CATEGORIES } from '../types/medical';

/**
 * Resolves or infers the standard clinical category for a report.
 */
export function resolveReportCategory(report: MedicalReport): ReportCategory {
  if (report.category && REPORT_CATEGORIES.includes(report.category as ReportCategory)) {
    return report.category as ReportCategory;
  }

  const titleLower = (report.title || '').toLowerCase();
  const summaryLower = (report.overallSummary || '').toLowerCase();
  const params = report.parameters || [];
  const paramNames = params.map((p) => (p.name || '').toLowerCase()).join(' ');

  // 1. Complete Blood Count
  if (
    titleLower.includes('blood count') ||
    titleLower.includes('cbc') ||
    titleLower.includes('hemogram') ||
    paramNames.includes('haemoglobin') ||
    paramNames.includes('hemoglobin') ||
    paramNames.includes('platelet') ||
    paramNames.includes('wbc') ||
    paramNames.includes('rbc')
  ) {
    return 'Complete Blood Count';
  }

  // 2. Lipid Profile
  if (
    titleLower.includes('lipid') ||
    titleLower.includes('cholesterol') ||
    paramNames.includes('cholesterol') ||
    paramNames.includes('hdl') ||
    paramNames.includes('ldl') ||
    paramNames.includes('triglyceride')
  ) {
    return 'Lipid Profile';
  }

  // 3. Liver Function Test
  if (
    titleLower.includes('liver') ||
    titleLower.includes('hepatic') ||
    titleLower.includes('lft') ||
    paramNames.includes('alanine aminotransferase') ||
    /\balt\b/.test(paramNames) ||
    /\bast\b/.test(paramNames) ||
    paramNames.includes('bilirubin') ||
    paramNames.includes('alkaline phosphatase')
  ) {
    return 'Liver Function Test';
  }

  // 4. Kidney Function Test
  if (
    titleLower.includes('kidney') ||
    titleLower.includes('renal') ||
    titleLower.includes('kft') ||
    paramNames.includes('creatinine') ||
    paramNames.includes('urea') ||
    paramNames.includes('egfr') ||
    paramNames.includes('blood urea nitrogen') ||
    paramNames.includes('bun')
  ) {
    return 'Kidney Function Test';
  }

  // 5. Thyroid Function Test
  if (
    titleLower.includes('thyroid') ||
    titleLower.includes('tft') ||
    paramNames.includes('tsh') ||
    paramNames.includes('free t3') ||
    paramNames.includes('free t4')
  ) {
    return 'Thyroid Function Test';
  }

  // 6. Blood Glucose Test
  if (
    titleLower.includes('glucose') ||
    titleLower.includes('diabetes') ||
    titleLower.includes('glycemic') ||
    titleLower.includes('hba1c') ||
    paramNames.includes('fasting blood glucose') ||
    paramNames.includes('hba1c') ||
    paramNames.includes('glycated hemoglobin')
  ) {
    return 'Blood Glucose Test';
  }

  // 7. Vitamin Test
  if (
    titleLower.includes('vitamin') ||
    paramNames.includes('vitamin d') ||
    paramNames.includes('vitamin b12') ||
    paramNames.includes('folate') ||
    paramNames.includes('ferritin')
  ) {
    return 'Vitamin Test';
  }

  // 8. Urinalysis
  if (
    titleLower.includes('urinalysis') ||
    titleLower.includes('urine') ||
    paramNames.includes('urine protein') ||
    paramNames.includes('specific gravity')
  ) {
    return 'Urinalysis';
  }

  return 'General Laboratory Report';
}

export type VaultSortOption =
  | 'upload_desc'
  | 'upload_asc'
  | 'report_date_desc'
  | 'report_date_asc'
  | 'title_asc'
  | 'title_desc'
  | 'flagged_desc'
  | 'parameters_desc';

export type VaultDateFilter = 'all' | '30d' | '90d' | '6m' | '1y' | 'custom';

export interface VaultFilterOptions {
  searchQuery?: string;
  category?: 'all' | ReportCategory | string;
  dateFilter?: VaultDateFilter;
  customStartDate?: string;
  customEndDate?: string;
  sortBy?: VaultSortOption;
}

/**
 * Filters and searches medical reports according to title, category, and date boundaries.
 */
export function filterMedicalReports(
  reports: MedicalReport[],
  options: VaultFilterOptions,
  referenceNow = new Date()
): MedicalReport[] {
  const {
    searchQuery = '',
    category = 'all',
    dateFilter = 'all',
    customStartDate,
    customEndDate,
  } = options;

  const q = searchQuery.trim().toLowerCase();

  return reports.filter((rep) => {
    // 1. Search Query (Title, Laboratory, Patient Reference, Source Filename, Notes)
    if (q) {
      const matchTitle = (rep.title || '').toLowerCase().includes(q);
      const matchLab = (rep.laboratoryName || '').toLowerCase().includes(q);
      const matchRef = (rep.patientReference || '').toLowerCase().includes(q);
      const matchFile = (rep.sourceFileName || '').toLowerCase().includes(q);
      const matchNotes = (rep.unclassifiedNotes || '').toLowerCase().includes(q);
      if (!matchTitle && !matchLab && !matchRef && !matchFile && !matchNotes) {
        return false;
      }
    }

    // 2. Category Filter
    if (category !== 'all') {
      const resolved = resolveReportCategory(rep);
      if (resolved !== category) {
        return false;
      }
    }

    // 3. Date Filter
    if (dateFilter !== 'all') {
      const reportDateMs = new Date(rep.reportDate || '1970-01-01').getTime();
      const nowMs = referenceNow.getTime();
      if (!Number.isFinite(reportDateMs)) return false;
      if (dateFilter !== 'custom' && reportDateMs > nowMs) return false;

      if (dateFilter === '30d') {
        if (nowMs - reportDateMs > 30 * 24 * 60 * 60 * 1000) return false;
      } else if (dateFilter === '90d') {
        if (nowMs - reportDateMs > 90 * 24 * 60 * 60 * 1000) return false;
      } else if (dateFilter === '6m') {
        if (nowMs - reportDateMs > 182 * 24 * 60 * 60 * 1000) return false;
      } else if (dateFilter === '1y') {
        if (nowMs - reportDateMs > 365 * 24 * 60 * 60 * 1000) return false;
      } else if (dateFilter === 'custom') {
        if (customStartDate) {
          const startMs = new Date(customStartDate).getTime();
          if (reportDateMs < startMs) return false;
        }
        if (customEndDate) {
          const endMs = new Date(customEndDate).getTime() + 24 * 60 * 60 * 1000;
          if (reportDateMs >= endMs) return false;
        }
      }
    }

    return true;
  });
}

/**
 * Sorts medical reports by upload date, report date, title, or biomarker flags.
 */
export function sortMedicalReports(
  reports: MedicalReport[],
  sortBy: VaultSortOption = 'report_date_desc'
): MedicalReport[] {
  return [...reports].sort((a, b) => {
    switch (sortBy) {
      case 'report_date_desc':
        return new Date(b.reportDate || '1970-01-01').getTime() - new Date(a.reportDate || '1970-01-01').getTime();
      case 'report_date_asc':
        return new Date(a.reportDate || '1970-01-01').getTime() - new Date(b.reportDate || '1970-01-01').getTime();
      case 'upload_desc':
        return new Date(b.uploadedAt || '1970-01-01').getTime() - new Date(a.uploadedAt || '1970-01-01').getTime();
      case 'upload_asc':
        return new Date(a.uploadedAt || '1970-01-01').getTime() - new Date(b.uploadedAt || '1970-01-01').getTime();
      case 'title_asc':
        return (a.title || '').localeCompare(b.title || '');
      case 'title_desc':
        return (b.title || '').localeCompare(a.title || '');
      case 'flagged_desc': {
        const flagA = (a.parameters || []).filter((p) => p.status !== 'optimal').length;
        const flagB = (b.parameters || []).filter((p) => p.status !== 'optimal').length;
        return flagB - flagA;
      }
      case 'parameters_desc':
        return (b.parameters || []).length - (a.parameters || []).length;
      default:
        return 0;
    }
  });
}

/**
 * Calculates pagination slice.
 */
export function paginateMedicalReports(
  reports: MedicalReport[],
  page: number,
  pageSize: number
): {
  items: MedicalReport[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
} {
  const totalItems = reports.length;
  pageSize = Number.isFinite(pageSize) && pageSize > 0 ? Math.floor(pageSize) : 10;
  page = Number.isFinite(page) ? Math.floor(page) : 1;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const items = reports.slice(startIndex, endIndex);

  return {
    items,
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
  };
}
