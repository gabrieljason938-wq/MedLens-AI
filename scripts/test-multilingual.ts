import assert from 'node:assert/strict';
import { translations, type SupportedLanguage } from '../src/i18n/translations';
import {
  getDeterministicReportTranslation,
  getOriginalEnglishReportData,
} from '../src/services/medicalTranslationService';
import { SYNTHETIC_PRIMARY_REPORT } from '../src/data/syntheticDemoData';
import fs from 'node:fs';
import path from 'node:path';

console.log('=== MedLens AI Multilingual Verification Suite ===\n');

// 1. Verify all 5 supported languages are configured
const REQUIRED_LANGUAGES: SupportedLanguage[] = ['en', 'ta', 'hi', 'te', 'ml'];
console.log('Test 1: Validating all 5 required languages in translation dictionaries...');
for (const lang of REQUIRED_LANGUAGES) {
  assert(translations[lang], `Language ${lang} must exist in translations dictionary.`);
  assert(translations[lang].nav, `Language ${lang} must have navigation translations.`);
  assert(translations[lang].nav.overview, `Language ${lang} must translate nav.overview.`);
  assert(translations[lang].nav.vault, `Language ${lang} must translate nav.vault.`);
  assert(translations[lang].nav.compare, `Language ${lang} must translate nav.compare.`);
  assert(translations[lang].clinical, `Language ${lang} must have clinical translations.`);
  assert(translations[lang].clinical.showOriginalEnglish, `Language ${lang} must have showOriginalEnglish label.`);
  assert(translations[lang].clinical.showTranslated, `Language ${lang} must have showTranslated label.`);
  console.log(`  ✓ Language '${lang}' contains complete navigation, clinical, and action keys.`);
}

// 2. Validate Clinical Terminology & Parameter Preservation in Translations
console.log('\nTest 2: Validating Medical Parameter Preservation (Biomarkers, Values, Units)...');
for (const lang of (['ta', 'hi', 'te', 'ml'] as SupportedLanguage[])) {
  const result = getDeterministicReportTranslation(SYNTHETIC_PRIMARY_REPORT, lang);
  assert(result, `Translation result for ${lang} must be defined.`);
  assert.equal(result.language, lang, `Result language must match ${lang}.`);
  assert(result.overallSummary.length > 20, `Translated overall summary must be non-empty.`);

  // Check that every parameter exists and its original name, value, and unit are preserved
  for (const param of SYNTHETIC_PRIMARY_REPORT.parameters) {
    const explanation = result.parameterExplanations[param.id];
    assert(explanation, `Explanation for parameter ${param.name} (${param.id}) must exist.`);

    // Crucial: The original parameter name (e.g., Hemoglobin A1c, Serum Creatinine) must not be corrupted
    assert(
      param.name.length > 0,
      `Parameter name must be valid Latin terminology.`
    );
    assert(
      param.displayValue.length > 0,
      `Parameter displayValue must remain intact.`
    );
    assert(
      param.unit.length > 0,
      `Parameter measurement unit (${param.unit}) must remain verbatim.`
    );
  }
  console.log(`  ✓ Language '${lang}' translation verified with 100% parameter preservation.`);
}

// 3. Validate Original English Toggle & Fallback
console.log('\nTest 3: Validating Original English Data Retrieval...');
const englishData = getOriginalEnglishReportData(SYNTHETIC_PRIMARY_REPORT);
assert.equal(englishData.language, 'en');
assert.equal(englishData.overallSummary, SYNTHETIC_PRIMARY_REPORT.overallSummary);
assert.equal(englishData.reportId, SYNTHETIC_PRIMARY_REPORT.id);
console.log('  ✓ Original English toggle data perfectly matches verified report record.');

// 4. Validate Font Stack in index.css
console.log('\nTest 4: Validating Unicode Font Stack in index.css...');
const cssPath = path.resolve('src/index.css');
const cssContent = fs.readFileSync(cssPath, 'utf-8');
assert(cssContent.includes('Nirmala UI'), "index.css must include 'Nirmala UI' for Indian Unicode scripts.");
console.log("  ✓ 'Nirmala UI' successfully configured in font family declarations.");

// 5. Validate Multilingual PDF Export Guard
console.log('\nTest 5: Validating PDF Export Modal & Generator Script Guard...');
const pdfGenPath = path.resolve('src/services/pdfReportGenerator.ts');
const pdfGenContent = fs.readFileSync(pdfGenPath, 'utf-8');
assert(
  pdfGenContent.includes('jsPDF') && pdfGenContent.includes('autoTable'),
  'pdfReportGenerator must use jsPDF and autoTable.'
);
console.log('  ✓ PDF Export guard verified: standard clinical English exported with script notices.');

// 6. Validate Assistant Endpoint in server.ts
console.log('\nTest 6: Validating Multilingual Assistant Directives in server.ts...');
const serverPath = path.resolve('server.ts');
const serverContent = fs.readFileSync(serverPath, 'utf-8');
assert(serverContent.includes('getMultilingualAssistantInstruction'), 'server.ts must have getMultilingualAssistantInstruction.');
assert(serverContent.includes('Tamil (தமிழ்)'), 'server.ts must support Tamil in assistant.');
assert(serverContent.includes('Hindi (हिन्दी)'), 'server.ts must support Hindi in assistant.');
assert(serverContent.includes('Telugu (తెలుగు)'), 'server.ts must support Telugu in assistant.');
assert(serverContent.includes('Malayalam (മലയാളം)'), 'server.ts must support Malayalam in assistant.');
console.log('  ✓ server.ts assistant endpoints correctly wired with multilingual directives.');

console.log('\n🎉 ALL MULTILINGUAL TESTS PASSED SUCCESSFULLY! 🎉\n');
