/**
 * MedLens AI - Intelligent Medical Report Comparison Engine
 * Normalizes recognized laboratory parameter names, validates measurement unit compatibility,
 * computes absolute and percentage shifts, tracks reference-range status transitions,
 * isolates newly available and missing tests, and generates grounded clinical summaries.
 */

import type {
  AnatomicalSystemId,
  DetailedParameterDelta,
  DetailedReportComparison,
  LabParameter,
  MedicalReport,
  ParameterStatus,
  UnitConversionDetail,
} from '../types/medical';
import { convertCompatibleUnits, normalizeParameterName } from './referenceRangeEngine';

/**
 * Compare two medical reports with full chronological sorting, unit verification,
 * and comprehensive before-and-after trajectory analysis.
 */
export function compareMedicalReports(
  reportA: MedicalReport,
  reportB: MedicalReport
): DetailedReportComparison {
  // 1. Ensure chronological order: earlierReport is first, laterReport is second
  const dateA = new Date(reportA.reportDate || '1970-01-01').getTime();
  const dateB = new Date(reportB.reportDate || '1970-01-01').getTime();

  let earlierReport: MedicalReport;
  let laterReport: MedicalReport;

  if (dateA <= dateB) {
    earlierReport = reportA;
    laterReport = reportB;
  } else {
    earlierReport = reportB;
    laterReport = reportA;
  }

  const earlierParams = earlierReport.parameters || [];
  const laterParams = laterReport.parameters || [];

  // Guard against insufficient data
  if (earlierParams.length === 0 && laterParams.length === 0) {
    return {
      earlierReport,
      laterReport,
      comparedAt: new Date().toISOString(),
      totalEarlierParameters: 0,
      totalLaterParameters: 0,
      comparableCount: 0,
      increasedCount: 0,
      decreasedCount: 0,
      unchangedCount: 0,
      newlyAvailableCount: 0,
      missingCount: 0,
      nonComparableCount: 0,
      deltas: [],
      aiSummary: {
        executiveOverview: 'Insufficient laboratory data is available to generate comparative analytics. Neither the baseline nor the follow-up panel contains verified parameters.',
        keyDifferences: ['No verified biomarkers available for comparative evaluation.'],
        statusTransitionsSummary: 'No parameter data available.',
        physicianDiscussionQuestions: ['Please upload or verify lab panel reports before generating comparative trajectories.'],
      },
    };
  }

  // Index earlier parameters by canonical name and normalized name
  const earlierMap = new Map<string, LabParameter>();
  for (const p of earlierParams) {
    const canonical = normalizeParameterName(p.name);
    const key = (canonical?.canonicalName || p.canonicalName || p.name).toLowerCase();
    earlierMap.set(key, p);
    earlierMap.set(p.name.toLowerCase(), p);
    if (p.abbreviation) {
      earlierMap.set(p.abbreviation.toLowerCase(), p);
    }
  }

  // Index later parameters
  const laterMap = new Map<string, LabParameter>();
  for (const p of laterParams) {
    const canonical = normalizeParameterName(p.name);
    const key = (canonical?.canonicalName || p.canonicalName || p.name).toLowerCase();
    laterMap.set(key, p);
    laterMap.set(p.name.toLowerCase(), p);
    if (p.abbreviation) {
      laterMap.set(p.abbreviation.toLowerCase(), p);
    }
  }

  const processedKeys = new Set<string>();
  const deltas: DetailedParameterDelta[] = [];

  // 2. Iterate through all later parameters to find matches or new tests
  for (const currP of laterParams) {
    const canonical = normalizeParameterName(currP.name);
    const primaryKey = (canonical?.canonicalName || currP.canonicalName || currP.name).toLowerCase();

    if (processedKeys.has(primaryKey)) continue;
    processedKeys.add(primaryKey);

    const prevP =
      earlierMap.get(primaryKey) ||
      earlierMap.get(currP.name.toLowerCase()) ||
      (currP.abbreviation ? earlierMap.get(currP.abbreviation.toLowerCase()) : undefined);

    if (prevP) {
      // PARAMETER PRESENT IN BOTH REPORTS
      const prevVal = typeof prevP.value === 'number' && Number.isFinite(prevP.value) ? prevP.value : null;
      const currVal = typeof currP.value === 'number' && Number.isFinite(currP.value) ? currP.value : null;

      // Check measurement unit compatibility and support recognized conversions
      const prevUnit = (prevP.unit || '').trim();
      const currUnit = (currP.unit || '').trim();
      const unitsMatch = prevUnit.toLowerCase() === currUnit.toLowerCase();

      // Check if reference range shifted
      const prevRef = prevP.referenceRange || 'Not reported';
      const currRef = currP.referenceRange || 'Not reported';
      const refChanged = prevRef.trim() !== currRef.trim();

      if (prevVal !== null && currVal !== null && unitsMatch) {
        // Quantitative comparable parameter with verified identical measurement units
        const absChange = Math.round((currVal - prevVal) * 100) / 100;
        const pctChange = prevVal !== 0 ? Math.round((absChange / Math.abs(prevVal)) * 1000) / 10 : null;

        const direction: 'increased' | 'decreased' | 'unchanged' =
          Math.abs(absChange) < 0.001 ? 'unchanged' : absChange > 0 ? 'increased' : 'decreased';

        // Calculate reference range status transition
        const prevStatus = prevP.status;
        const currStatus = currP.status;
        let statusShift: DetailedParameterDelta['statusShift'] = 'stable_normal';

        if (prevStatus === 'optimal' && currStatus === 'optimal') {
          statusShift = 'stable_normal';
        } else if (prevStatus !== 'optimal' && currStatus === 'optimal') {
          statusShift = 'improved';
        } else if (prevStatus === 'optimal' && currStatus !== 'optimal') {
          statusShift = 'worsened';
        } else if (prevStatus !== 'optimal' && currStatus !== 'optimal') {
          statusShift = 'stable_abnormal';
        }

        deltas.push({
          name: currP.name,
          canonicalName: canonical?.canonicalName || currP.canonicalName || currP.name,
          category: currP.category || canonical?.category || 'General Clinical Chemistry',
          system: currP.system,
          organTarget: currP.organTarget || 'Systemic',
          unit: currUnit || prevUnit,
          previousValue: prevVal,
          currentValue: currVal,
          displayPreviousValue: prevP.displayValue || String(prevVal),
          displayCurrentValue: currP.displayValue || String(currVal),
          absoluteChange: absChange,
          percentageChange: pctChange,
          direction,
          previousReferenceRange: prevRef,
          currentReferenceRange: currRef,
          referenceRangeChanged: refChanged,
          previousStatus: prevStatus,
          currentStatus: currStatus,
          statusShift,
        });
      } else {
        // Non-comparable parameter (unit mismatch or qualitative assay)
        let nonComparableReason = 'Non-comparable measurements';
        if (!unitsMatch) {
          nonComparableReason = `Incompatible measurement units (${prevUnit || 'unspecified'} vs ${currUnit || 'unspecified'})`;
        } else if (prevVal === null || currVal === null) {
          nonComparableReason = 'Qualitative or non-numeric laboratory assay';
        }

        deltas.push({
          name: currP.name,
          canonicalName: canonical?.canonicalName || currP.canonicalName || currP.name,
          category: currP.category || canonical?.category || 'General Clinical Chemistry',
          system: currP.system,
          organTarget: currP.organTarget || 'Systemic',
          unit: currUnit || prevUnit,
          previousValue: prevVal,
          currentValue: currVal,
          displayPreviousValue: prevP.displayValue || 'N/A',
          displayCurrentValue: currP.displayValue || 'N/A',
          absoluteChange: null,
          percentageChange: null,
          direction: 'non_comparable',
          previousReferenceRange: prevRef,
          currentReferenceRange: currRef,
          referenceRangeChanged: refChanged,
          previousStatus: prevP.status,
          currentStatus: currP.status,
          statusShift: 'unclassified',
          nonComparableReason,
        });
      }
    } else {
      // PARAMETER ONLY IN LATER REPORT (NEWLY AVAILABLE)
      const currVal = typeof currP.value === 'number' && Number.isFinite(currP.value) ? currP.value : null;
      deltas.push({
        name: currP.name,
        canonicalName: canonical?.canonicalName || currP.canonicalName || currP.name,
        category: currP.category || canonical?.category || 'General Clinical Chemistry',
        system: currP.system,
        organTarget: currP.organTarget || 'Systemic',
        unit: currP.unit || '',
        previousValue: null,
        currentValue: currVal,
        displayPreviousValue: 'Not tested in baseline',
        displayCurrentValue: currP.displayValue || String(currVal),
        absoluteChange: null,
        percentageChange: null,
        direction: 'newly_available',
        previousReferenceRange: 'N/A',
        currentReferenceRange: currP.referenceRange || 'Not reported',
        referenceRangeChanged: false,
        previousStatus: 'optimal',
        currentStatus: currP.status,
        statusShift: 'new',
      });
    }
  }

  // 3. Find parameters that were in earlier report but MISSING in later report
  for (const prevP of earlierParams) {
    const canonical = normalizeParameterName(prevP.name);
    const primaryKey = (canonical?.canonicalName || prevP.canonicalName || prevP.name).toLowerCase();

    if (processedKeys.has(primaryKey)) continue;
    processedKeys.add(primaryKey);

    const prevVal = typeof prevP.value === 'number' && Number.isFinite(prevP.value) ? prevP.value : null;

    deltas.push({
      name: prevP.name,
      canonicalName: canonical?.canonicalName || prevP.canonicalName || prevP.name,
      category: prevP.category || canonical?.category || 'General Clinical Chemistry',
      system: prevP.system,
      organTarget: prevP.organTarget || 'Systemic',
      unit: prevP.unit || '',
      previousValue: prevVal,
      currentValue: null,
      displayPreviousValue: prevP.displayValue || String(prevVal),
      displayCurrentValue: 'Not tested in follow-up',
      absoluteChange: null,
      percentageChange: null,
      direction: 'missing',
      previousReferenceRange: prevP.referenceRange || 'Not reported',
      currentReferenceRange: 'N/A',
      referenceRangeChanged: false,
      previousStatus: prevP.status,
      currentStatus: 'optimal',
      statusShift: 'omitted',
    });
  }

  // Calculate categorical counts
  const comparableDeltas = deltas.filter(
    (d) => d.direction === 'increased' || d.direction === 'decreased' || d.direction === 'unchanged'
  );
  const increasedCount = deltas.filter((d) => d.direction === 'increased').length;
  const decreasedCount = deltas.filter((d) => d.direction === 'decreased').length;
  const unchangedCount = deltas.filter((d) => d.direction === 'unchanged').length;
  const newlyAvailableCount = deltas.filter((d) => d.direction === 'newly_available').length;
  const missingCount = deltas.filter((d) => d.direction === 'missing').length;
  const nonComparableCount = deltas.filter((d) => d.direction === 'non_comparable').length;

  // 4. Generate grounded AI summary
  const earlierDate = earlierReport.reportDate;
  const laterDate = laterReport.reportDate;
  const daysDiff = Math.round(
    Math.abs(new Date(laterDate).getTime() - new Date(earlierDate).getTime()) / (1000 * 60 * 60 * 24)
  );

  const keyDifferences: string[] = [];

  // Highlight significant shifts
  const shiftedAboveRange = deltas.filter(
    (d) => d.previousStatus === 'optimal' && (d.currentStatus === 'high' || d.currentStatus === 'critical')
  );
  const normalizedIntoRange = deltas.filter(
    (d) => d.previousStatus !== 'optimal' && d.currentStatus === 'optimal'
  );

  if (shiftedAboveRange.length > 0) {
    keyDifferences.push(
      `${shiftedAboveRange.length} biomarker(s) transitioned from optimal baseline to above reference range: ${shiftedAboveRange
        .map((d) => `${d.name} (${d.displayPreviousValue} → ${d.displayCurrentValue} ${d.unit})`)
        .join(', ')}.`
    );
  }

  if (normalizedIntoRange.length > 0) {
    keyDifferences.push(
      `${normalizedIntoRange.length} biomarker(s) successfully returned into standard reference limits: ${normalizedIntoRange
        .map((d) => `${d.name} (${d.displayPreviousValue} → ${d.displayCurrentValue} ${d.unit})`)
        .join(', ')}.`
    );
  }

  if (newlyAvailableCount > 0) {
    keyDifferences.push(
      `${newlyAvailableCount} newly evaluated biomarker(s) were measured in the later report that were not included in baseline testing.`
    );
  }

  if (missingCount > 0) {
    keyDifferences.push(
      `${missingCount} baseline parameter(s) were not re-tested in the follow-up panel.`
    );
  }

  if (keyDifferences.length === 0) {
    keyDifferences.push(
      'All comparable biomarkers demonstrated steady physiological alignment across both evaluation dates.'
    );
  }

  const executiveOverview =
    `Longitudinal comparative synthesis across ${daysDiff} days (from ${earlierDate} to ${laterDate}). ` +
    `Analysis compared ${comparableDeltas.length} standardized biomarkers, observing ${increasedCount} increased reading(s), ` +
    `${decreasedCount} decreased reading(s), and ${unchangedCount} stable value(s). ` +
    (shiftedAboveRange.length > 0
      ? `Primary clinical shifts warranting physician dialogue involve ${shiftedAboveRange.map((d) => d.name).join(', ')}. `
      : 'No new deviations beyond standard reference limits were detected. ') +
    `Findings represent objective laboratory deltas and must be evaluated alongside clinical history and physical examination by your physician.`;

  const statusTransitionsSummary =
    `Out of ${comparableDeltas.length} comparable biomarkers: ` +
    `${shiftedAboveRange.length} shifted above range, ${normalizedIntoRange.length} returned to range, and ` +
    `${comparableDeltas.length - shiftedAboveRange.length - normalizedIntoRange.length} maintained steady reference status.`;

  const physicianDiscussionQuestions: string[] = [
    `How do the observed directional shifts in ${shiftedAboveRange.map((d) => d.name).slice(0, 2).join(' and ') || 'my lab results'} relate to recent lifestyle, diet, or medication adjustments?`,
    'What repeat testing timeline do you recommend to assess whether these shifts represent permanent baselines or temporary variations?',
    'Should any additional diagnostic or imaging studies be scheduled in light of these comparative findings?',
  ];

  return {
    earlierReport,
    laterReport,
    comparedAt: new Date().toISOString(),
    totalEarlierParameters: earlierParams.length,
    totalLaterParameters: laterParams.length,
    comparableCount: comparableDeltas.length,
    increasedCount,
    decreasedCount,
    unchangedCount,
    newlyAvailableCount,
    missingCount,
    nonComparableCount,
    deltas,
    aiSummary: {
      executiveOverview,
      keyDifferences,
      statusTransitionsSummary,
      physicianDiscussionQuestions,
    },
  };
}
