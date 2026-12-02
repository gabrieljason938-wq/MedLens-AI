/**
 * MedLens AI - Clinical Medical PDF Generation System
 * Generates professional, printable A4 clinical analysis documents using jsPDF and jspdf-autotable.
 * Supports: Full Analysis Report, Summary-Only Report, Historical Trends Report, and Side-by-Side Comparison Report.
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  DetailedParameterDelta,
  DetailedReportComparison,
  LabParameter,
  MedicalReport,
} from '../types/medical';
import { formatReportDate } from '../utils/formatters';
import { resolveReportCategory } from './reportVaultService';
import { compareMedicalReports } from './reportComparisonService';
import { normalizeParameterName } from './referenceRangeEngine';

export type PdfExportType = 'full' | 'summary' | 'trends' | 'comparison';

export interface PdfReportGenerationOptions {
  exportType: PdfExportType;
  patientNameAuthorized?: boolean;
  authorizedPatientName?: string;
  secondaryReport?: MedicalReport | null;
  historicalReports?: MedicalReport[];
  onProgress?: (progress: number, stage: string) => void;
}

// Color Palette Constants for Professional A4 Medical Printing
const COLOR = {
  white: [255, 255, 255] as [number, number, number],
  medicalBlue: [3, 105, 161] as [number, number, number], // Sky-700
  deepCyan: [14, 116, 144] as [number, number, number], // Cyan-700
  slate900: [15, 23, 42] as [number, number, number],
  slate700: [51, 65, 85] as [number, number, number],
  slate500: [100, 116, 139] as [number, number, number],
  slate300: [203, 213, 225] as [number, number, number],
  slate100: [241, 245, 249] as [number, number, number],
  slate50: [248, 250, 252] as [number, number, number],
  // Badges
  roseText: [190, 18, 60] as [number, number, number],
  roseBg: [255, 241, 242] as [number, number, number],
  amberText: [180, 83, 9] as [number, number, number],
  amberBg: [254, 243, 199] as [number, number, number],
  emeraldText: [15, 118, 110] as [number, number, number],
  emeraldBg: [240, 253, 250] as [number, number, number],
};

const PAGE = {
  width: 210,
  height: 297,
  marginLeft: 14,
  marginRight: 14,
  marginTop: 14,
  marginBottom: 16,
  contentWidth: 182,
  maxY: 275,
};

/**
 * Ensures Y does not exceed the page limit. If it does, adds a new page and returns top margin.
 */
function checkPageBreak(doc: jsPDF, currentY: number, neededSpace: number): number {
  if (currentY + neededSpace > PAGE.maxY) {
    doc.addPage();
    return PAGE.marginTop;
  }
  return currentY;
}

let cachedBrandLogoDataUrl: string | null = null;

async function preloadBrandLogo(): Promise<void> {
  if (cachedBrandLogoDataUrl || typeof window === 'undefined' || typeof fetch === 'undefined') {
    return;
  }
  try {
    const res = await fetch('/branding/medlens-icon.png');
    if (!res.ok) return;
    const blob = await res.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (dataUrl) {
      cachedBrandLogoDataUrl = dataUrl;
    }
  } catch {
    // Gracefully skip logo image if unavailable in headless/offline contexts
  }
}

/**
 * Draws the MedLens AI clinical branding header at the top of a page.
 */
function drawHeader(
  doc: jsPDF,
  startY: number,
  subtitle: string,
  exportType: PdfExportType
): number {
  let y = startY;

  // Notice Bar: AI-Assisted Interpretation
  doc.setFillColor(...COLOR.slate100);
  doc.rect(PAGE.marginLeft, y, PAGE.contentWidth, 6, 'F');
  doc.setDrawColor(...COLOR.slate300);
  doc.rect(PAGE.marginLeft, y, PAGE.contentWidth, 6, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...COLOR.deepCyan);
  doc.text(
    'CONFIDENTIAL CLINICAL REVIEW · AI-ASSISTED INTERPRETATION (NOT AN OFFICIAL DIAGNOSIS)',
    PAGE.marginLeft + 3,
    y + 4.2
  );

  const genDateStr = `Generated: ${new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLOR.slate500);
  doc.text(genDateStr, PAGE.marginLeft + PAGE.contentWidth - 3, y + 4.2, { align: 'right' });

  y += 10;

  // Brand Logo & Name & Subtitle
  let textStartX = PAGE.marginLeft;
  if (cachedBrandLogoDataUrl) {
    try {
      doc.addImage(cachedBrandLogoDataUrl, 'PNG', PAGE.marginLeft, y - 3.5, 11, 11, undefined, 'FAST');
      textStartX = PAGE.marginLeft + 13.5;
    } catch {
      // Fallback to text-only header if jsPDF rejects image encoding
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...COLOR.deepCyan);
  doc.text('MEDLENS AI', textStartX, y + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate500);
  doc.text('Clinical Diagnostic Intelligence Platform', textStartX, y + 7);

  // Document Badge on Right
  const badgeMap: Record<PdfExportType, string> = {
    full: 'COMPREHENSIVE ANALYSIS REPORT',
    summary: 'EXECUTIVE CLINICAL SUMMARY',
    trends: 'LONGITUDINAL TRENDS REPORT',
    comparison: 'SIDE-BY-SIDE COMPARISON REPORT',
  };
  const badgeText = badgeMap[exportType] || 'MEDICAL ANALYSIS REPORT';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text(badgeText, PAGE.marginLeft + PAGE.contentWidth, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR.slate500);
  doc.text(subtitle, PAGE.marginLeft + PAGE.contentWidth, y + 7, { align: 'right' });

  y += 11;

  // Thin separator rule
  doc.setDrawColor(...COLOR.slate300);
  doc.setLineWidth(0.4);
  doc.line(PAGE.marginLeft, y, PAGE.marginLeft + PAGE.contentWidth, y);

  return y + 4;
}

/**
 * Draws patient and report metadata panel.
 */
function drawReportMetaCard(
  doc: jsPDF,
  startY: number,
  report: MedicalReport,
  options: PdfReportGenerationOptions
): number {
  let y = startY;
  const cardHeight = 28;

  doc.setFillColor(...COLOR.slate50);
  doc.setDrawColor(...COLOR.slate300);
  doc.setLineWidth(0.3);
  doc.roundedRect(PAGE.marginLeft, y, PAGE.contentWidth, cardHeight, 2, 2, 'FD');

  const leftX = PAGE.marginLeft + 4;
  const col2X = PAGE.marginLeft + 64;
  const col3X = PAGE.marginLeft + 128;

  // Row 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('REPORT TITLE:', leftX, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.deepCyan);
  const titleText = doc.splitTextToSize(report.title || 'Untitled Medical Panel', 56);
  doc.text(titleText[0] || '', leftX, y + 9.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('REPORT CATEGORY:', col2X, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate700);
  doc.text(resolveReportCategory(report), col2X, y + 9.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('PATIENT IDENTIFIER:', col3X, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate700);
  const patientDisplay = options.patientNameAuthorized && options.authorizedPatientName?.trim()
    ? options.authorizedPatientName.trim()
    : options.patientNameAuthorized && report.patientReference?.trim()
    ? report.patientReference.trim()
    : 'Protected User Profile (Anonymized)';
  doc.text(patientDisplay, col3X, y + 9.5);

  // Row 2
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('CLINICAL REPORT DATE:', leftX, y + 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate700);
  doc.text(formatReportDate(report.reportDate), leftX, y + 21.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('LABORATORY / CENTER:', col2X, y + 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate700);
  doc.text(report.laboratoryName || 'Diagnostic Laboratory (Unspecified)', col2X, y + 21.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('BIOMARKER SUMMARY:', col3X, y + 17);

  const totalParams = report.parameters?.length || 0;
  const verifiedCount = report.parameters?.filter((p) => p.verificationStatus === 'verified').length || 0;
  const outsideCount = report.parameters?.filter((p) =>
    ['above_range', 'below_range', 'outside_range', 'high', 'low', 'critical'].includes(p.status || p.classification || '')
  ).length || 0;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate700);
  doc.text(`${totalParams} Total · ${verifiedCount} Verified · `, col3X, y + 21.5);

  if (outsideCount > 0) {
    doc.setTextColor(...COLOR.roseText);
    doc.setFont('helvetica', 'bold');
    doc.text(`${outsideCount} Flagged`, col3X + 38, y + 21.5);
  } else {
    doc.setTextColor(...COLOR.emeraldText);
    doc.setFont('helvetica', 'bold');
    doc.text(`0 Flagged (Normal)`, col3X + 38, y + 21.5);
  }

  return y + cardHeight + 5;
}

/**
 * Draws the AI overview, anatomical systems, and plain language summary.
 */
function drawOverviewSection(doc: jsPDF, startY: number, report: MedicalReport): number {
  let y = checkPageBreak(doc, startY, 35);

  // Section Heading
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text('1. Medical Analysis Overview', PAGE.marginLeft, y);
  y += 5;

  // Overview paragraph
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate700);

  const summary = report.overallSummary || 'Automated clinical extraction completed for this diagnostic panel.';
  const summaryLines = doc.splitTextToSize(summary, PAGE.contentWidth);
  doc.text(summaryLines, PAGE.marginLeft, y);
  y += summaryLines.length * 4.2 + 3;

  // Systems affected
  if (report.systemsAffected && report.systemsAffected.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR.slate900);
    doc.text('Physiological Systems Evaluated: ', PAGE.marginLeft, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLOR.deepCyan);
    const systemsText = report.systemsAffected.map((s) => s.toUpperCase()).join(' · ');
    doc.text(systemsText, PAGE.marginLeft + 46, y);
    y += 5;
  }

  return y + 2;
}

/**
 * Draws priority insights and clinician questions.
 */
function drawInsightsSection(doc: jsPDF, startY: number, report: MedicalReport): number {
  const insights = report.insights || [];
  if (insights.length === 0) return startY;

  let y = checkPageBreak(doc, startY, 40);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text('2. AI-Generated Clinical Insights & Priority Findings', PAGE.marginLeft, y);
  y += 5;

  for (const ins of insights.slice(0, 4)) {
    y = checkPageBreak(doc, y, 22);

    const isPriority = ins.severity === 'priority';
    const isAttention = ins.severity === 'attention';

    // Box style based on severity
    if (isPriority) {
      doc.setFillColor(...COLOR.roseBg);
      doc.setDrawColor(...COLOR.roseText);
    } else if (isAttention) {
      doc.setFillColor(...COLOR.amberBg);
      doc.setDrawColor(...COLOR.amberText);
    } else {
      doc.setFillColor(...COLOR.slate50);
      doc.setDrawColor(...COLOR.slate300);
    }

    doc.roundedRect(PAGE.marginLeft, y, PAGE.contentWidth, 14, 1.5, 1.5, 'FD');

    // Severity pill text
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    if (isPriority) doc.setTextColor(...COLOR.roseText);
    else if (isAttention) doc.setTextColor(...COLOR.amberText);
    else doc.setTextColor(...COLOR.deepCyan);

    const severityTag = `[${ins.severity.toUpperCase()} · ${ins.system.toUpperCase()}]`;
    doc.text(severityTag, PAGE.marginLeft + 3, y + 4.2);

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.slate900);
    doc.text(ins.title, PAGE.marginLeft + 35, y + 4.2);

    // Summary
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR.slate700);
    const summaryLines = doc.splitTextToSize(ins.summary, PAGE.contentWidth - 6);
    doc.text(summaryLines[0] || '', PAGE.marginLeft + 3, y + 9);
    if (summaryLines[1]) {
      doc.text(summaryLines[1], PAGE.marginLeft + 3, y + 12.5);
    }

    y += 16;
  }

  return y + 2;
}

/**
 * Draws verified laboratory parameter table using jspdf-autotable.
 */
function drawParameterTable(
  doc: jsPDF,
  startY: number,
  parameters: LabParameter[],
  onlyFlagged = false
): number {
  let y = checkPageBreak(doc, startY, 40);

  const displayList = onlyFlagged
    ? parameters.filter((p) =>
        ['above_range', 'below_range', 'outside_range', 'high', 'low', 'critical'].includes(
          p.status || p.classification || ''
        )
      )
    : parameters;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text(
    onlyFlagged
      ? 'Verified Outside-Range Biomarkers (Requiring Clinical Correlation)'
      : '3. Verified Laboratory Biomarkers & Reference Ranges',
    PAGE.marginLeft,
    y
  );
  y += 4;

  if (displayList.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.emeraldText);
    doc.text('All verified parameters are within standard reference intervals.', PAGE.marginLeft, y + 4);
    return y + 10;
  }

  const tableHead = [
    [
      'Laboratory Biomarker',
      'Value',
      'Unit',
      'Reference Range',
      'Clinical Status',
      'Verification',
    ],
  ];

  const tableBody = displayList.map((p) => {
    let statusLabel = 'Within Range';
    if (p.status === 'high' || p.classification === 'above_range') statusLabel = 'Above Range';
    else if (p.status === 'low' || p.classification === 'below_range') statusLabel = 'Below Range';
    else if (p.status === 'critical') statusLabel = 'Critical';
    else if (p.status === 'borderline') statusLabel = 'Borderline';
    else if (p.status === 'optimal') statusLabel = 'Optimal';

    const verificationLabel = p.verificationStatus === 'verified' ? 'Verified' : 'Unverified';

    return [
      p.canonicalName || p.name,
      p.displayValue || (p.value !== null && p.value !== undefined ? String(p.value) : '--'),
      p.unit || '--',
      p.referenceRange || '--',
      statusLabel,
      verificationLabel,
    ];
  });

  autoTable(doc, {
    startY: y,
    head: tableHead,
    body: tableBody,
    margin: { left: PAGE.marginLeft, right: PAGE.marginRight },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: COLOR.slate900,
      lineColor: COLOR.slate300,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: COLOR.deepCyan,
      textColor: COLOR.white,
      fontStyle: 'bold',
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 50, fontStyle: 'bold' },
      1: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 32, halign: 'center' },
      4: { cellWidth: 34, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 24, halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: COLOR.slate50,
    },
    didParseCell: (data) => {
      // Highlight Status column
      if (data.section === 'body' && data.column.index === 4) {
        const val = String(data.cell.raw || '');
        if (val === 'Above Range' || val === 'Below Range' || val === 'Critical') {
          data.cell.styles.fillColor = COLOR.roseBg;
          data.cell.styles.textColor = COLOR.roseText;
        } else if (val === 'Borderline') {
          data.cell.styles.fillColor = COLOR.amberBg;
          data.cell.styles.textColor = COLOR.amberText;
        } else if (val === 'Optimal' || val === 'Within Range') {
          data.cell.styles.fillColor = COLOR.emeraldBg;
          data.cell.styles.textColor = COLOR.emeraldText;
        }
      }
    },
  });

  // autoTable updates lastAutoTable on the doc instance
  const lastTable = (doc as any).lastAutoTable;
  return lastTable ? lastTable.finalY + 6 : y + 30;
}

/**
 * Draws educational explanations for biomarkers.
 */
function drawEducationalSection(doc: jsPDF, startY: number, parameters: LabParameter[]): number {
  const explainedParams = parameters.filter((p) => p.explanation || p.clinicalNote);
  if (explainedParams.length === 0) return startY;

  let y = checkPageBreak(doc, startY, 35);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text('4. Relevant Educational Explanations & Clinical Context', PAGE.marginLeft, y);
  y += 5;

  for (const p of explainedParams.slice(0, 4)) {
    y = checkPageBreak(doc, y, 16);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR.slate900);
    doc.text(`• ${p.canonicalName || p.name}:`, PAGE.marginLeft, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR.slate700);

    const desc = (typeof p.explanation === 'object' && p.explanation !== null)
      ? `${p.explanation.normalFunction || ''} ${p.explanation.implication || ''}`.trim() || p.clinicalNote
      : String(p.explanation || p.clinicalNote || '');
    const lines = doc.splitTextToSize(desc, PAGE.contentWidth - 6);
    doc.text(lines, PAGE.marginLeft + 4, y + 4);

    y += lines.length * 4 + 4;
  }

  return y + 2;
}

/**
 * Draws follow-up recommendations and clinician questions.
 */
function drawFollowUpSection(doc: jsPDF, startY: number, report: MedicalReport): number {
  const followUps = report.followUpRecommendations || [];
  if (followUps.length === 0) return startY;

  let y = checkPageBreak(doc, startY, 30);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text('5. Suggested Physician Follow-Up Topics', PAGE.marginLeft, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate700);

  for (const item of followUps.slice(0, 5)) {
    y = checkPageBreak(doc, y, 10);
    const lines = doc.splitTextToSize(`• ${item}`, PAGE.contentWidth);
    doc.text(lines, PAGE.marginLeft, y);
    y += lines.length * 3.8 + 1.5;
  }

  return y + 3;
}

/**
 * Draws analysis limitations and the required medical review disclaimer.
 */
function drawLimitationsAndDisclaimer(doc: jsPDF, startY: number): number {
  let y = checkPageBreak(doc, startY, 48);

  // Limitations
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLOR.slate900);
  doc.text('Analysis Limitations:', PAGE.marginLeft, y);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR.slate700);
  const limitations =
    '1. Digital OCR extraction and automated biomarker mapping are dependent upon document image clarity and layout standardization.\n' +
    '2. Baseline reference ranges reflect general adult demographic baselines; localized laboratory reference intervals always supersede algorithmic classifications.\n' +
    '3. This automated summary does not constitute an official laboratory report, medical diagnosis, or treatment prescription.';
  const limLines = doc.splitTextToSize(limitations, PAGE.contentWidth);
  doc.text(limLines, PAGE.marginLeft, y);
  y += limLines.length * 3.6 + 4;

  y = checkPageBreak(doc, y, 28);

  // Medical Review Disclaimer Box
  doc.setFillColor(...COLOR.slate100);
  doc.setDrawColor(...COLOR.slate300);
  doc.setLineWidth(0.3);
  doc.roundedRect(PAGE.marginLeft, y, PAGE.contentWidth, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR.deepCyan);
  doc.text('MANDATORY CLINICAL REVIEW & LEGAL DISCLAIMER', PAGE.marginLeft + 3, y + 4.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLOR.slate700);
  const disclaimerText =
    'This document is an educational AI-assisted analysis synthesized by MedLens AI from user-provided laboratory documents. ' +
    'It is NOT an official laboratory report, physician diagnosis, treatment plan, or medical certificate. No hospital seal, medical doctor ' +
    'signature, or accredited certification is implied. Always review these results directly with a board-certified physician or qualified healthcare ' +
    'provider before taking any medical action or changing prescription regimens.';
  const discLines = doc.splitTextToSize(disclaimerText, PAGE.contentWidth - 6);
  doc.text(discLines, PAGE.marginLeft + 3, y + 8.5);

  return y + 26;
}

/**
 * Adds running footers and page numbers ("Page X of Y") to all pages.
 */
function applyFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Footer divider line
    doc.setDrawColor(...COLOR.slate300);
    doc.setLineWidth(0.3);
    doc.line(PAGE.marginLeft, 285, PAGE.marginLeft + PAGE.contentWidth, 285);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR.slate500);

    // Left: Legal notice
    doc.text(
      'MedLens AI · AI-Assisted Clinical Interpretation · Not an Official Diagnosis',
      PAGE.marginLeft,
      289.5
    );

    // Right: Page counter
    doc.text(`Page ${i} of ${totalPages}`, PAGE.marginLeft + PAGE.contentWidth, 289.5, {
      align: 'right',
    });
  }
}

// ============================================================================
// Specialized Document Generators
// ============================================================================

/**
 * Generates Full Medical Analysis Report.
 */
function buildFullReport(
  doc: jsPDF,
  report: MedicalReport,
  options: PdfReportGenerationOptions
): void {
  let y = drawHeader(doc, PAGE.marginTop, 'Complete Laboratory Panel Evaluation', 'full');
  y = drawReportMetaCard(doc, y, report, options);
  y = drawOverviewSection(doc, y, report);
  y = drawInsightsSection(doc, y, report);
  y = drawParameterTable(doc, y, report.parameters || []);
  y = drawEducationalSection(doc, y, report.parameters || []);
  y = drawFollowUpSection(doc, y, report);
  drawLimitationsAndDisclaimer(doc, y);
}

/**
 * Generates Summary-Only Medical Report.
 */
function buildSummaryReport(
  doc: jsPDF,
  report: MedicalReport,
  options: PdfReportGenerationOptions
): void {
  let y = drawHeader(doc, PAGE.marginTop, 'High-Yield Clinical Summary', 'summary');
  y = drawReportMetaCard(doc, y, report, options);
  y = drawOverviewSection(doc, y, report);
  y = drawInsightsSection(doc, y, report);
  y = drawParameterTable(doc, y, report.parameters || [], true);
  y = drawFollowUpSection(doc, y, report);
  drawLimitationsAndDisclaimer(doc, y);
}

/**
 * Generates Side-by-Side Comparison Report.
 */
function buildComparisonReport(
  doc: jsPDF,
  reportA: MedicalReport,
  options: PdfReportGenerationOptions
): void {
  const reportB = options.secondaryReport || reportA;
  const comparison = compareMedicalReports(reportA, reportB);

  let y = drawHeader(doc, PAGE.marginTop, 'Comparative Longitudinal Trajectory', 'comparison');

  // Comparative Meta Card
  const cardHeight = 32;
  doc.setFillColor(...COLOR.slate50);
  doc.setDrawColor(...COLOR.slate300);
  doc.setLineWidth(0.3);
  doc.roundedRect(PAGE.marginLeft, y, PAGE.contentWidth, cardHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('BASELINE PANEL (A):', PAGE.marginLeft + 4, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.deepCyan);
  doc.text(`${comparison.earlierReport.title} · ${formatReportDate(comparison.earlierReport.reportDate)}`, PAGE.marginLeft + 4, y + 9.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('FOLLOW-UP PANEL (B):', PAGE.marginLeft + 4, y + 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.deepCyan);
  doc.text(`${comparison.laterReport.title} · ${formatReportDate(comparison.laterReport.reportDate)}`, PAGE.marginLeft + 4, y + 21.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('COMPARISON METRICS:', PAGE.marginLeft + 110, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate700);
  doc.text(
    `Comparable: ${comparison.comparableCount} · Increased: ${comparison.increasedCount} · Decreased: ${comparison.decreasedCount}`,
    PAGE.marginLeft + 110,
    y + 9.5
  );
  doc.text(
    `Unchanged: ${comparison.unchangedCount} · Incompatible Units: ${comparison.nonComparableCount}`,
    PAGE.marginLeft + 110,
    y + 14
  );

  y += cardHeight + 6;

  // AI Comparison Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text('1. Longitudinal AI Comparative Summary', PAGE.marginLeft, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.slate700);
  const overviewLines = doc.splitTextToSize(comparison.aiSummary.executiveOverview, PAGE.contentWidth);
  doc.text(overviewLines, PAGE.marginLeft, y);
  y += overviewLines.length * 4.2 + 4;

  // Comparative Parameters Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text('2. Parameter Shift & Delta Analysis', PAGE.marginLeft, y);
  y += 4;

  const tableHead = [
    [
      'Biomarker',
      'Baseline (A)',
      'Follow-up (B)',
      'Unit',
      'Change (Delta)',
      'Trajectory Shift',
    ],
  ];

  const tableBody = comparison.deltas.map((d) => {
    const valA = d.displayPreviousValue || (d.previousValue !== null ? String(d.previousValue) : '--');
    const valB = d.displayCurrentValue || (d.currentValue !== null ? String(d.currentValue) : '--');

    let deltaStr = '--';
    if (d.direction === 'non_comparable') {
      deltaStr = d.nonComparableReason || 'Incompatible Units';
    } else if (d.absoluteChange !== null) {
      const sign = d.absoluteChange > 0 ? '+' : '';
      const pct = d.percentageChange !== null ? ` (${d.percentageChange > 0 ? '+' : ''}${d.percentageChange}%)` : '';
      deltaStr = `${sign}${d.absoluteChange}${pct}`;
    }

    let shiftLabel = 'Unchanged';
    if (d.direction === 'increased') shiftLabel = 'Increased';
    else if (d.direction === 'decreased') shiftLabel = 'Decreased';
    else if (d.direction === 'newly_available') shiftLabel = 'Newly Added';
    else if (d.direction === 'missing') shiftLabel = 'Missing in Follow-up';
    else if (d.direction === 'non_comparable') shiftLabel = 'Non-Comparable';

    return [
      d.canonicalName || d.name,
      `${valA} (${d.previousStatus || '--'})`,
      `${valB} (${d.currentStatus || '--'})`,
      d.unit || '--',
      deltaStr,
      shiftLabel,
    ];
  });

  autoTable(doc, {
    startY: y,
    head: tableHead,
    body: tableBody,
    margin: { left: PAGE.marginLeft, right: PAGE.marginRight },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2,
      textColor: COLOR.slate900,
      lineColor: COLOR.slate300,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: COLOR.deepCyan,
      textColor: COLOR.white,
      fontStyle: 'bold',
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 46, fontStyle: 'bold' },
      1: { cellWidth: 28, halign: 'center' },
      2: { cellWidth: 28, halign: 'center' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: COLOR.slate50,
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const val = String(data.cell.raw || '');
        if (val === 'Increased') {
          data.cell.styles.fillColor = COLOR.roseBg;
          data.cell.styles.textColor = COLOR.roseText;
        } else if (val === 'Decreased') {
          data.cell.styles.fillColor = COLOR.amberBg;
          data.cell.styles.textColor = COLOR.amberText;
        } else if (val === 'Unchanged') {
          data.cell.styles.fillColor = COLOR.emeraldBg;
          data.cell.styles.textColor = COLOR.emeraldText;
        }
      }
    },
  });

  const lastTable = (doc as any).lastAutoTable;
  y = lastTable ? lastTable.finalY + 6 : y + 30;

  drawLimitationsAndDisclaimer(doc, y);
}

/**
 * Generates Historical Trends Multi-Report Document.
 */
function buildTrendsReport(
  doc: jsPDF,
  primaryReport: MedicalReport,
  options: PdfReportGenerationOptions
): void {
  const allReports = (options.historicalReports && options.historicalReports.length > 0)
    ? [...options.historicalReports].sort((a, b) => new Date(a.reportDate || '').getTime() - new Date(b.reportDate || '').getTime())
    : [primaryReport];

  let y = drawHeader(doc, PAGE.marginTop, 'Historical Longitudinal Trajectory', 'trends');

  // Overview Card
  const cardHeight = 24;
  doc.setFillColor(...COLOR.slate50);
  doc.setDrawColor(...COLOR.slate300);
  doc.setLineWidth(0.3);
  doc.roundedRect(PAGE.marginLeft, y, PAGE.contentWidth, cardHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate900);
  doc.text('TRENDS TIME-SERIES EVALUATION:', PAGE.marginLeft + 4, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR.deepCyan);
  doc.text(`${allReports.length} Historical Clinical Panels Tracked`, PAGE.marginLeft + 4, y + 9.5);

  const datesText = allReports.map((r) => formatReportDate(r.reportDate)).join(' → ');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR.slate700);
  doc.text(`Timeline: ${datesText}`, PAGE.marginLeft + 4, y + 16);

  y += cardHeight + 6;

  // Biomarker longitudinal mapping
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR.medicalBlue);
  doc.text('Longitudinal Biomarker Tracking Matrix', PAGE.marginLeft, y);
  y += 4;

  const firstRep = allReports[0];
  const lastRep = allReports[allReports.length - 1];

  const tableHead = [
    [
      'Biomarker',
      `Baseline (${formatReportDate(firstRep.reportDate)})`,
      `Latest (${formatReportDate(lastRep.reportDate)})`,
      'Unit',
      'Net Change',
      'Trajectory',
    ],
  ];

  // Group by canonical name across first and last reports
  const baselineMap = new Map<string, LabParameter>();
  (firstRep.parameters || []).forEach((p) => {
    const key = (normalizeParameterName(p.name)?.canonicalName || p.name).toLowerCase();
    baselineMap.set(key, p);
  });

  const latestMap = new Map<string, LabParameter>();
  (lastRep.parameters || []).forEach((p) => {
    const key = (normalizeParameterName(p.name)?.canonicalName || p.name).toLowerCase();
    latestMap.set(key, p);
  });

  const allKeys = Array.from(new Set([...baselineMap.keys(), ...latestMap.keys()]));

  const tableBody = allKeys.map((key) => {
    const pBase = baselineMap.get(key);
    const pLast = latestMap.get(key);
    const name = pLast?.canonicalName || pLast?.name || pBase?.canonicalName || pBase?.name || key;

    const valA = pBase?.value !== null && pBase?.value !== undefined ? String(pBase.value) : '--';
    const valB = pLast?.value !== null && pLast?.value !== undefined ? String(pLast.value) : '--';
    const unit = pLast?.unit || pBase?.unit || '--';

    let netChange = '--';
    let trajectory = 'Stable';

    if (pBase?.value !== null && pBase?.value !== undefined && pLast?.value !== null && pLast?.value !== undefined) {
      const diff = Number((pLast.value - pBase.value).toFixed(2));
      netChange = diff > 0 ? `+${diff}` : String(diff);
      if (diff > 0.05) trajectory = 'Rising';
      else if (diff < -0.05) trajectory = 'Decreasing';
    } else if (pBase && !pLast) {
      trajectory = 'Not In Latest';
    } else if (!pBase && pLast) {
      trajectory = 'Newly Added';
    }

    return [
      name,
      `${valA} (${pBase?.status || '--'})`,
      `${valB} (${pLast?.status || '--'})`,
      unit,
      netChange,
      trajectory,
    ];
  });

  autoTable(doc, {
    startY: y,
    head: tableHead,
    body: tableBody,
    margin: { left: PAGE.marginLeft, right: PAGE.marginRight },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2,
      textColor: COLOR.slate900,
      lineColor: COLOR.slate300,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: COLOR.deepCyan,
      textColor: COLOR.white,
      fontStyle: 'bold',
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 50, fontStyle: 'bold' },
      1: { cellWidth: 28, halign: 'center' },
      2: { cellWidth: 28, halign: 'center' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: COLOR.slate50,
    },
  });

  const lastTable = (doc as any).lastAutoTable;
  y = lastTable ? lastTable.finalY + 6 : y + 30;

  drawLimitationsAndDisclaimer(doc, y);
}

// ============================================================================
// Main Public API
// ============================================================================

/**
 * Generates an authorized medical PDF document according to specified export options.
 * Returns jsPDF instance, Blob, Blob URL for inline viewing, and a standard sanitized filename.
 */
export async function generateMedicalReportPdf(
  report: MedicalReport,
  options: PdfReportGenerationOptions
): Promise<{ doc: jsPDF; blob: Blob; blobUrl: string; filename: string }> {
  options.onProgress?.(10, 'Initializing PDF canvas...');
  await preloadBrandLogo();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Set document metadata
  doc.setProperties({
    title: `MedLens AI - ${report.title}`,
    subject: 'AI-Assisted Medical Report Interpretation',
    author: 'MedLens AI Diagnostic System',
    creator: 'MedLens AI PDF Generation Engine',
  });

  options.onProgress?.(30, 'Rendering clinical sections...');

  switch (options.exportType) {
    case 'summary':
      buildSummaryReport(doc, report, options);
      break;
    case 'comparison':
      buildComparisonReport(doc, report, options);
      break;
    case 'trends':
      buildTrendsReport(doc, report, options);
      break;
    case 'full':
    default:
      buildFullReport(doc, report, options);
      break;
  }

  options.onProgress?.(80, 'Applying clinical disclaimers and page numbering...');
  applyFooters(doc);

  options.onProgress?.(95, 'Synthesizing output binary...');
  const arrayBuffer = doc.output('arraybuffer');
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  const cleanTitle = (report.title || 'Report')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 30);
  const dateStr = (report.reportDate || 'date').slice(0, 10);
  const filename = `MedLens_${options.exportType.toUpperCase()}_${cleanTitle}_${dateStr}.pdf`;

  options.onProgress?.(100, 'PDF generation complete.');

  return { doc, blob, blobUrl, filename };
}

/**
 * Generates and immediately downloads the medical PDF report in the user's browser.
 */
export async function downloadMedicalReportPdf(
  report: MedicalReport,
  options: PdfReportGenerationOptions
): Promise<string> {
  const { blobUrl, filename } = await generateMedicalReportPdf(report, options);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  return filename;
}

/**
 * Triggers native print preview for a generated PDF blob URL.
 */
export function printMedicalReportPdf(blobUrl: string): void {
  const printWindow = window.open(blobUrl, '_blank');
  if (printWindow) {
    printWindow.focus();
    printWindow.print();
  } else {
    // Fallback: create hidden iframe to print
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = blobUrl;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.warn('Iframe print fallback notice:', err);
      }
    };
  }
}
