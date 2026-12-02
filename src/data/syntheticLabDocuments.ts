export interface SyntheticLabTemplate {
  id: string;
  title: string;
  category: string;
  description: string;
  patientId: string;
  laboratoryName: string;
  collectionDate: string;
  sections: Array<{
    name: string;
    items: Array<{
      test: string;
      value: string;
      flag?: 'H' | 'L' | 'CRIT' | '';
      refRange: string;
      unit: string;
      unclear?: boolean;
    }>;
  }>;
}

export const SYNTHETIC_LAB_TEMPLATES: SyntheticLabTemplate[] = [
  {
    id: 'synth-cmp-lipids',
    title: 'Comprehensive Metabolic Panel & Lipid Profile',
    category: 'Metabolic & Cardiovascular Panel',
    description: 'Clean high-resolution laboratory report with 10 correlated biomarkers, ideal for digital text and OCR testing.',
    patientId: 'SYNTH-9482 (Simulated Patient)',
    laboratoryName: 'BioAnalytics Diagnostic Core Laboratory',
    collectionDate: '2026-10-18',
    sections: [
      {
        name: 'HEPATIC & RENAL PROFILE',
        items: [
          { test: 'Alanine Aminotransferase (ALT)', value: '58', flag: 'H', refRange: '7 - 56', unit: 'U/L' },
          { test: 'Aspartate Aminotransferase (AST)', value: '42', flag: 'H', refRange: '10 - 40', unit: 'U/L' },
          { test: 'Serum Creatinine', value: '0.9', flag: '', refRange: '0.7 - 1.3', unit: 'mg/dL' },
          { test: 'Blood Urea Nitrogen (BUN)', value: '14', flag: '', refRange: '7 - 20', unit: 'mg/dL' },
          { test: 'Serum Albumin', value: '4.4', flag: '', refRange: '3.5 - 5.5', unit: 'g/dL' },
        ],
      },
      {
        name: 'LIPID PROFILE & GLUCOSE',
        items: [
          { test: 'Total Cholesterol', value: '214', flag: 'H', refRange: '< 200', unit: 'mg/dL' },
          { test: 'LDL Cholesterol', value: '144', flag: 'H', refRange: '< 100', unit: 'mg/dL' },
          { test: 'HDL Cholesterol', value: '42', flag: '', refRange: '> 40', unit: 'mg/dL' },
          { test: 'Serum Triglycerides', value: '180', flag: 'H', refRange: '< 150', unit: 'mg/dL' },
          { test: 'Fasting Blood Glucose', value: '104', flag: 'H', refRange: '70 - 99', unit: 'mg/dL' },
        ],
      },
    ],
  },
  {
    id: 'synth-cbc-differential',
    title: 'Complete Blood Count (CBC) with Differential',
    category: 'Hematology Panel',
    description: 'Hematologic cellular assessment testing leukocyte, erythrocyte, and platelet parameters with reference ranges.',
    patientId: 'SYNTH-5120 (Simulated Patient)',
    laboratoryName: 'Apex Clinical Hematology Reference Lab',
    collectionDate: '2026-10-24',
    sections: [
      {
        name: 'COMPLETE BLOOD COUNT',
        items: [
          { test: 'White Blood Cell Count (WBC)', value: '8.4', flag: '', refRange: '4.5 - 11.0', unit: '10^3/µL' },
          { test: 'Red Blood Cell Count (RBC)', value: '4.92', flag: '', refRange: '4.3 - 5.9', unit: '10^6/µL' },
          { test: 'Hemoglobin (Hgb)', value: '15.4', flag: '', refRange: '13.5 - 17.5', unit: 'g/dL' },
          { test: 'Hematocrit (Hct)', value: '45.2', flag: '', refRange: '38.8 - 50.0', unit: '%' },
          { test: 'Platelet Count (PLT)', value: '265', flag: '', refRange: '150 - 450', unit: '10^3/µL' },
        ],
      },
    ],
  },
  {
    id: 'synth-unclear-incomplete',
    title: 'Scanned Emergency Lab Slip (Low Clarity & Incomplete)',
    category: 'Manual Verification Challenge',
    description: 'Demonstrates missing values, smudged characters, and unstated reference ranges requiring clinician review.',
    patientId: 'SYNTH-7731 (Trauma Intake)',
    laboratoryName: 'Metro Regional Hospital STAT Lab',
    collectionDate: '2026-11-02',
    sections: [
      {
        name: 'STAT CHEMISTRY',
        items: [
          { test: 'Serum Potassium (K)', value: '5.4', flag: 'H', refRange: '3.5 - 5.0', unit: 'mEq/L' },
          { test: 'Serum Sodium (Na)', value: '138', flag: '', refRange: '135 - 145', unit: 'mEq/L' },
          { test: 'Cardiac Troponin I', value: '0.08', flag: 'CRIT', refRange: '< 0.04', unit: 'ng/mL' },
          { test: 'Serum Calcium (Ca)', value: '', flag: '', refRange: '8.5 - 10.2', unit: 'mg/dL', unclear: true },
        ],
      },
    ],
  },
];

/**
 * Generates an authentic visual medical laboratory report onto an HTML5 canvas,
 * mimicking genuine laboratory typography, headers, barcodes, and tabular layout.
 */
export function drawSyntheticLabCanvas(
  template: SyntheticLabTemplate,
  canvasWidth = 1200,
  canvasHeight = 1600,
  addScanNoise = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Background Paper
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Margin guidelines
  const margin = 80;
  let y = margin;

  // Header Bar / Hospital Letterhead
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(template.laboratoryName.toUpperCase(), margin, y);
  y += 30;

  ctx.fillStyle = '#475569';
  ctx.font = '16px sans-serif';
  ctx.fillText('CLINICAL PATHOLOGY DIVISION · ACCREDITED REFERENCE LABORATORY', margin, y);
  y += 15;

  // Divider Line
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(canvasWidth - margin, y);
  ctx.stroke();
  y += 35;

  // Patient & Specimen Metadata Box
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.fillRect(margin, y, canvasWidth - 2 * margin, 110);
  ctx.strokeRect(margin, y, canvasWidth - 2 * margin, 110);

  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`Patient ID: ${template.patientId}`, margin + 20, y + 35);
  ctx.fillText(`Report Title: ${template.title}`, margin + 20, y + 65);
  ctx.fillText(`Collection Date: ${template.collectionDate}`, margin + 20, y + 95);

  ctx.font = '14px monospace';
  ctx.fillText('STATUS: VERIFIED FINAL', canvasWidth - margin - 240, y + 35);
  ctx.fillText('SPECIMEN: SERUM / PLASMA', canvasWidth - margin - 240, y + 65);
  ctx.fillText('ACCESSION: ACC-2026-9812', canvasWidth - margin - 240, y + 95);
  y += 140;

  // Report Sections & Results Table
  for (const section of template.sections) {
    ctx.fillStyle = '#0369A1';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(section.name, margin, y);
    y += 12;

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(canvasWidth - margin, y);
    ctx.stroke();
    y += 25;

    // Table Header
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('ANALYTICAL TEST NAME', margin, y);
    ctx.fillText('RESULT', margin + 440, y);
    ctx.fillText('FLAG', margin + 570, y);
    ctx.fillText('REFERENCE INTERVAL', margin + 660, y);
    ctx.fillText('UNITS', margin + 870, y);
    y += 22;

    // Table Rows
    for (const item of section.items) {
      // Row alternating highlight
      ctx.fillStyle = '#1E293B';
      ctx.font = '15px sans-serif';

      if (item.unclear) {
        // Draw smudged / unreadable text for testing manual verification
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(item.test, margin, y);
        ctx.fillText('[UNREADABLE]', margin + 440, y);
        ctx.fillText('', margin + 570, y);
        ctx.fillText(item.refRange, margin + 660, y);
        ctx.fillText(item.unit, margin + 870, y);
      } else {
        ctx.fillText(item.test, margin, y);

        // Result value
        if (item.flag === 'H' || item.flag === 'CRIT') {
          ctx.font = 'bold 16px sans-serif';
          ctx.fillStyle = '#DC2626';
        } else if (item.flag === 'L') {
          ctx.font = 'bold 16px sans-serif';
          ctx.fillStyle = '#2563EB';
        } else {
          ctx.font = '15px sans-serif';
          ctx.fillStyle = '#0F172A';
        }
        ctx.fillText(item.value, margin + 440, y);

        // Flag
        ctx.fillText(item.flag || '', margin + 570, y);

        // Reference interval and unit
        ctx.font = '15px sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText(item.refRange, margin + 660, y);
        ctx.fillText(item.unit, margin + 870, y);
      }

      y += 34;
    }

    y += 35;
  }

  // Simulated Barcode at bottom
  y = canvasHeight - 120;
  ctx.fillStyle = '#0F172A';
  for (let x = margin; x < margin + 300; x += 4) {
    const barWidth = (x % 3 === 0 ? 2 : 1) * ((x * 7) % 3 + 1);
    ctx.fillRect(x, y, barWidth, 40);
  }
  ctx.font = '12px monospace';
  ctx.fillText('*MEDLENS-SYNTH-BARCODE-VERIFIED*', margin, y + 60);

  // Add realistic scanner noise if requested
  if (addScanNoise) {
    const imgData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (Math.random() < 0.03) {
        const noise = (Math.random() - 0.5) * 80;
        data[i] = Math.min(255, Math.max(0, data[i] + noise));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas;
}

/**
 * Generates an actual synthetic medical test file (PNG image or synthetic text PDF)
 * ready for testing the full upload, OCR extraction, and verification workflow.
 */
export async function generateSyntheticLabFile(
  templateId = 'synth-cmp-lipids',
  format: 'png' | 'pdf' = 'png'
): Promise<File> {
  const template =
    SYNTHETIC_LAB_TEMPLATES.find((t) => t.id === templateId) || SYNTHETIC_LAB_TEMPLATES[0];

  const isScannedChallenge = templateId === 'synth-unclear-incomplete';
  const canvas = drawSyntheticLabCanvas(template, 1200, 1600, isScannedChallenge);

  if (format === 'png') {
    const blob = await new Promise<Blob>((resolve) => {
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/png');
    });
    return new File([blob], `${template.id}.png`, { type: 'image/png' });
  }

  // Generate synthetic text-based document
  let textContent = `${template.laboratoryName}\n`;
  textContent += `CLINICAL PATHOLOGY REPORT\n`;
  textContent += `Patient ID: ${template.patientId}\n`;
  textContent += `Title: ${template.title}\n`;
  textContent += `Date: ${template.collectionDate}\n\n`;

  for (const sec of template.sections) {
    textContent += `--- ${sec.name} ---\n`;
    for (const item of sec.items) {
      textContent += `${item.test}   ${item.value || 'UNREADABLE'}   ${item.unit}   ${item.refRange}   ${item.flag || ''}\n`;
    }
    textContent += '\n';
  }

  // Create lightweight plain/PDF file
  const blob = new Blob([textContent], { type: 'application/pdf' });
  return new File([blob], `${template.id}.pdf`, { type: 'application/pdf' });
}
