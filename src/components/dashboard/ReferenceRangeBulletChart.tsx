import { UiText, ui } from '../../i18n/UiText';
import React from 'react';
import type { LabParameter, ReferenceClassification } from '../../types/medical';

interface ReferenceRangeBulletChartProps {
  parameter: LabParameter;
  showLabels?: boolean;
}

export const ReferenceRangeBulletChart: React.FC<ReferenceRangeBulletChartProps> = ({
  parameter,
  showLabels = true,
}) => {
  const { value, displayValue, unit, classification, qualitativeResult } = parameter;
  const referenceMin = parameter.referenceMin ?? null;
  const referenceMax = parameter.referenceMax ?? null;

  // If qualitative or unclassified without numeric values
  if (value === null || (referenceMin === null && referenceMax === null)) {
    return (
      <div className="flex items-center gap-2 text-xs py-1">
        {qualitativeResult ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <UiText value={"Qualitative:"} /><UiText value={qualitativeResult} />
          </span>
        ) : (
          <span className="text-[11px] text-slate-400 italic font-mono">
            <UiText value={"Unclassified · Source did not report numeric limits"} /></span>
        )}
      </div>
    );
  }

  // Calculate visual scale boundaries
  let axisMin = 0;
  let axisMax = 100;
  let normalStartPct = 30;
  let normalEndPct = 70;
  let valuePct = 50;

  if (referenceMin !== null && referenceMax !== null) {
    const span = referenceMax - referenceMin;
    axisMin = Math.max(0, referenceMin - span * 0.4);
    axisMax = referenceMax + span * 0.4;
    const totalSpan = axisMax - axisMin;

    normalStartPct = ((referenceMin - axisMin) / totalSpan) * 100;
    normalEndPct = ((referenceMax - axisMin) / totalSpan) * 100;
    valuePct = Math.min(100, Math.max(0, ((value - axisMin) / totalSpan) * 100));
  } else if (referenceMax !== null) {
    axisMin = 0;
    axisMax = referenceMax * 1.5;
    normalStartPct = 0;
    normalEndPct = (referenceMax / axisMax) * 100;
    valuePct = Math.min(100, Math.max(0, (value / axisMax) * 100));
  } else if (referenceMin !== null) {
    axisMin = Math.max(0, referenceMin * 0.4);
    axisMax = referenceMin * 2.0;
    const totalSpan = axisMax - axisMin;
    normalStartPct = ((referenceMin - axisMin) / totalSpan) * 100;
    normalEndPct = 100;
    valuePct = Math.min(100, Math.max(0, ((value - axisMin) / totalSpan) * 100));
  }

  // Marker colors based on classification
  const isOptimal = classification === 'within_range' || parameter.status === 'optimal';
  const isHigh = classification === 'above_range' || parameter.status === 'high' || parameter.status === 'critical';
  const isLow = classification === 'below_range' || parameter.status === 'low';

  const markerColor = isOptimal
    ? 'bg-emerald-500 ring-emerald-500/30'
    : isHigh
    ? 'bg-rose-500 ring-rose-500/30'
    : isLow
    ? 'bg-blue-500 ring-blue-500/30'
    : 'bg-amber-500 ring-amber-500/30';

  return (
    <div className="w-full space-y-1.5 py-1">
      {/* Horizontal Range Bar */}
      <div className="relative h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex shadow-inner">
        {/* Low Zone */}
        {normalStartPct > 0 && (
          <div
            className="h-full bg-blue-500/20 border-r border-blue-500/40"
            style={{ width: `${normalStartPct}%` }}
            title={ui("Below Reference Range")}
          />
        )}

        {/* Target Reference Range Interval */}
        <div
          className="h-full bg-emerald-500/25 dark:bg-emerald-500/20 border-x border-emerald-500/50"
          style={{ width: `${Math.max(2, normalEndPct - normalStartPct)}%` }}
          title={`Target Reference Interval: ${parameter.referenceRange}`}
        />

        {/* High Zone */}
        {normalEndPct < 100 && (
          <div
            className="h-full bg-rose-500/20 border-l border-rose-500/40 flex-1"
            title={ui("Above Reference Range")}
          />
        )}
      </div>

      {/* Patient Measured Value Marker Pin */}
      <div className="relative w-full h-3">
        <div
          className="absolute -top-3.5 -translate-x-1/2 flex flex-col items-center group transition-all"
          style={{ left: `${valuePct}%` }}
        >
          {/* Circular Marker with Ring */}
          <div className={`w-3.5 h-3.5 rounded-full ring-4 shadow-md ${markerColor} transition-transform group-hover:scale-125`} />

          {/* Marker Tooltip on Hover */}
          <div className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none absolute bottom-5 px-2 py-1 rounded bg-slate-900 text-white text-[10px] whitespace-nowrap z-20 shadow-lg border border-slate-700">
            <span>
              <UiText value={"Measured:"} /><strong><UiText value={displayValue} /> <UiText value={unit} /></strong>
            </span>
            <span className="block text-[9px] text-slate-400">
              <UiText value={"Target:"} /><UiText value={parameter.referenceRange} />
            </span>
          </div>
        </div>
      </div>

      {/* Lower & Upper Reference Labels */}
      {showLabels && (
        <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 dark:text-slate-400 px-0.5">
          <span><UiText value={referenceMin !== null ? `${referenceMin} ${unit}` : '< Target'} /></span>
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            <UiText value={displayValue} /> <UiText value={unit} />
          </span>
          <span><UiText value={referenceMax !== null ? `${referenceMax} ${unit}` : '> Target'} /></span>
        </div>
      )}
    </div>
  );
};
