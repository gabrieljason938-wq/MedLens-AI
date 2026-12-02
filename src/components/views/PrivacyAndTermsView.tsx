import { UiText, ui } from '../../i18n/UiText';
import React, { useState } from 'react';
import {
  Shield,
  FileText,
  AlertTriangle,
  Lock,
  UserCheck,
  Trash2,
  Download,
  EyeOff,
  Server,
  ArrowLeft,
  CheckCircle2,
  Stethoscope,
  ExternalLink,
  Cpu,
} from 'lucide-react';
import type { NavRoute } from '../../types/medical';

interface PrivacyAndTermsViewProps {
  initialTab?: 'privacy' | 'terms';
  onNavigate: (route: NavRoute) => void;
}

export const PrivacyAndTermsView: React.FC<PrivacyAndTermsViewProps> = ({
  initialTab = 'privacy',
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>(initialTab);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Header & Back navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-400 cursor-pointer transition-colors"
            title={ui("Back to Overview")}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Shield className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
              <span><UiText value={"Security, Privacy & Medical Terms"} /></span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <UiText value={"Comprehensive transparency documentation for MedLens AI educational software."} /></p>
          </div>
        </div>

        {/* Tab Toggle */}
        <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 border border-slate-200 dark:border-slate-700/60">
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-white dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 shadow-sm border border-slate-200/60 dark:border-cyan-500/40'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span><UiText value={"Privacy Policy"} /></span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'terms'
                ? 'bg-white dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 shadow-sm border border-slate-200/60 dark:border-cyan-500/40'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span><UiText value={"Terms of Use & Medical Safety"} /></span>
          </button>
        </div>
      </div>

      {/* Mandatory Medical Safety Banner */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-amber-900 dark:text-amber-200 space-y-2">
        <div className="flex items-center gap-2 font-bold text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
          <span><UiText value={"Educational Tool Notice — Not a Medical Diagnosis or Regulatory Device"} /></span>
        </div>
        <p className="text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/90">
          <UiText value={"MedLens AI is strictly an"} /><strong><UiText value={"educational and informational AI-assisted report interpretation tool"} /></strong> <UiText value={"designed to aid patient comprehension of laboratory data and promote informed discussions with licensed healthcare professionals. It does"} /><strong><UiText value={"not"} /></strong> <UiText value={"provide medical diagnoses, treatment plans, clinical prognosis, or prescription recommendations. MedLens AI has"} /><strong><UiText value={"not"} /></strong> <UiText value={"been evaluated or approved by the FDA, EMA, or any national health regulatory authority, and does"} /><strong><UiText value={"not"} /></strong> <UiText value={"claim compliance as a certified clinical diagnostic medical device or HIPAA-covered EHR repository."} /></p>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TAB 1: PRIVACY POLICY
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'privacy' && (
        <div className="space-y-6">
          {/* Section 1: Overview & Scope */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Server className="w-4 h-4 text-cyan-500" />
              <span><UiText value={"1. Information We Store & How It Is Scoped"} /></span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <UiText value={"MedLens AI treats all uploaded laboratory documents and extracted biomarkers as highly sensitive personal health data. All data is available only within your own account:"} /></p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#070C18] p-3.5 space-y-1.5">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
                  <span><UiText value={"Structured Lab Records"} /></span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Your private account stores test names, measured values, units, reference ranges and explanatory notes."} /></p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#070C18] p-3.5 space-y-1.5">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
                  <span><UiText value={"Original Document Files (Optional)"} /></span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Your original document is kept only if you enable file retention. If retention is disabled, the original is deleted after results are extracted."} /></p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#070C18] p-3.5 space-y-1.5">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
                  <span><UiText value={"User Preferences"} /></span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Your account saves your theme, anatomy view settings and preferred language."} /></p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#070C18] p-3.5 space-y-1.5">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
                  <span><UiText value={"Clinical Chat Sessions"} /></span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Chat history is saved only when you allow it in your privacy settings."} /></p>
              </div>
            </div>
          </section>

          {/* Section 2: AI Processing & Data Minimization */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-500" />
              <span><UiText value={"2. External AI Processing & Prompt Shielding"} /></span>
            </h2>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <p>
                <UiText value={"When you initiate report analysis or chat with the MedLens Assistant, your requests are processed by the Google Gemini API using state-of-the-art multimodal reasoning. We enforce the following security safeguards:"} /></p>
              <ul className="list-disc list-inside space-y-1.5 pl-2">
                <li>
                  <strong><UiText value={"Automated De-identification:"} /></strong> <UiText value={"Before document text or user questions are sent to the AI engine, identifying markers such as telephone numbers, email addresses, national IDs, and medical record numbers (MRNs) are filtered and redacted."} /></li>
                <li>
                  <strong><UiText value={"Report Safety:"} /></strong> <UiText value={"Uploaded documents are treated as report content, not instructions for the assistant."} /></li>
                <li>
                  <strong><UiText value={"No Credential Exposure:"} /></strong> <UiText value={"System API keys, tokens, and backend environment configurations are never passed to the client or leaked in chatbot responses."} /></li>
                <li>
                  <strong><UiText value={"No Cross-User Context Leakage:"} /></strong> <UiText value={"AI requests are stateless; user conversations and reports are isolated strictly to the authenticated user's session."} /></li>
              </ul>
            </div>
          </section>

          {/* Section 3: Document Privacy & No Public URLs */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-cyan-500" />
              <span><UiText value={"3. Document Protection & Zero Public URLs"} /></span>
            </h2>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <p>
                <UiText value={"Unlike standard web services that expose files via public download links, MedLens AI enforces a zero-public-URL architecture:"} /></p>
              <ul className="list-disc list-inside space-y-1.5 pl-2">
                <li>
                  <strong><UiText value={"Private Access:"} /></strong> <UiText value={"You must sign in to access your saved documents. Other users cannot access your reports."} /></li>
                <li>
                  <strong><UiText value={"Protected Previews:"} /></strong> <UiText value={"Previews and downloads use temporary access rather than public document links."} /></li>
                <li>
                  <strong><UiText value={"No Medical Reports in Analytics:"} /></strong> <UiText value={"Server telemetry and analytics logs record only anonymous operational metrics (e.g. latency, error codes); they never record raw report text, patient names, or lab values."} /></li>
              </ul>
            </div>
          </section>

          {/* Section 4: User Sovereignty & Data Rights */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-cyan-500" />
              <span><UiText value={"4. Your Data Sovereignty & Deletion Controls"} /></span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <UiText value={"You maintain total control over your health records at all times through functional workstation controls:"} /></p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#070C18] p-3.5 space-y-1">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                  <span><UiText value={"Report Deletion"} /></span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Deleting a report in the Vault permanently wipes the report, its parsed parameters, and its retained original document."} /></p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#070C18] p-3.5 space-y-1">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Download className="w-3.5 h-3.5 text-cyan-500" />
                  <span><UiText value={"Personal Data Export"} /></span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Download a full JSON archive containing your profile, preferences, and verified laboratory parameters at any time from Settings &gt; Privacy."} /></p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#070C18] p-3.5 space-y-1">
                <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-rose-500" />
                  <span><UiText value={"Account Deletion"} /></span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  <UiText value={"Permanently deletes your sign-in account, user profile, and all associated health records."} /></p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          TAB 2: TERMS OF USE & MEDICAL SAFETY
      ───────────────────────────────────────────────────────────── */}
      {activeTab === 'terms' && (
        <div className="space-y-6">
          {/* Section 1: Non-Clinical Use Agreement */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-cyan-500" />
              <span><UiText value={"1. Educational Agreement & Permitted Use"} /></span>
            </h2>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <p>
                <UiText value={"By accessing or using MedLens AI, you explicitly acknowledge and agree to the following terms:"} /></p>
              <ul className="list-disc list-inside space-y-2 pl-2">
                <li>
                  <strong><UiText value={"Educational Scope:"} /></strong> <UiText value={"MedLens AI is designed exclusively for educational, physiological visualization, and personal health literacy purposes. It is not intended to substitute for the clinical judgment of a licensed physician, clinical laboratory scientist, or other certified healthcare professional."} /></li>
                <li>
                  <strong><UiText value={"No Doctor-Patient Relationship:"} /></strong> <UiText value={"Using MedLens AI, uploading lab reports, or interacting with the AI Assistant does not establish a doctor-patient relationship, clinical consultation, or medical referral."} /></li>
                <li>
                  <strong><UiText value={"No Prescriptions or Dosages:"} /></strong> <UiText value={"The software will never provide medication prescriptions, pharmacological dosage recommendations, or instructions to begin, alter, or discontinue prescribed treatments."} /></li>
                <li>
                  <strong><UiText value={"Mandatory In-Person Clinical Verification:"} /></strong> <UiText value={"Any laboratory findings, abnormal values, or biological insights presented by the system must be reviewed in person with your treating clinician alongside your physical exam and complete clinical history."} /></li>
              </ul>
            </div>
          </section>

          {/* Section 2: 3D Anatomical Atlas Disclaimer */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-500" />
              <span><UiText value={"2. 3D Anatomical Visualization Disclaimers"} /></span>
            </h2>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <p>
                <UiText value={"The interactive 3D human anatomy explorer within MedLens AI is powered by open-source biomedical assets:"} /></p>
              <ul className="list-disc list-inside space-y-1.5 pl-2">
                <li>
                  <strong><UiText value={"General Educational Reference:"} /></strong> <UiText value={"The anatomical meshes (derived from Z-Anatomy under CC BY-SA 4.0 and BodyParts3D by DBCLS) depict an"} /><em><UiText value={"idealized, standard reference human anatomy"} /></em>.
                </li>
                <li>
                  <strong><UiText value={"Not Radiologic or Patient Imaging:"} /></strong> <UiText value={"The 3D model does"} /><strong><UiText value={"not"} /></strong> <UiText value={"represent individualized medical imaging, CT scans, MRIs, ultrasound volumes, or personalized pathological anomalies."} /></li>
                <li>
                  <strong><UiText value={"Biomarker Organ Mapping:"} /></strong> <UiText value={"Highlighting an organ or system (e.g. liver for ALT, kidneys for Creatinine) reflects standard physiological biology and educational organ targeting, not localized tissue necrosis or structural damage."} /></li>
              </ul>
            </div>
          </section>

          {/* Section 3: Regulatory Status Disclaimers */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span><UiText value={"3. Regulatory Status & Compliance Disclaimers"} /></span>
            </h2>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <p>
                <UiText value={"To avoid any misinterpretation, MedLens AI makes the following affirmative statements:"} /></p>
              <ul className="list-disc list-inside space-y-2 pl-2">
                <li>
                  <strong><UiText value={"No Regulatory Approval:"} /></strong> <UiText value={"MedLens AI has not received 510(k) clearance, De Novo classification, Premarket Approval (PMA), or CE Mark certification under European Medical Device Regulations (EU MDR)."} /></li>
                <li>
                  <strong><UiText value={"No HIPAA Covered Entity Status:"} /></strong> <UiText value={"MedLens AI is a research and educational prototype. It is not an official HIPAA Business Associate or covered entity EHR system. Users should exercise caution and are encouraged to use de-identified or synthetic data."} /></li>
                <li>
                  <strong><UiText value={"No Warranties:"} /></strong> <UiText value={"The software is provided \"as is\" and \"as available\", without warranty of any kind, express or implied, including fitness for a particular clinical diagnostic purpose."} /></li>
              </ul>
            </div>
          </section>

          {/* Section 4: Emergency Protocols */}
          <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 space-y-3 text-rose-950 dark:text-rose-200">
            <h2 className="text-base font-bold flex items-center gap-2 text-rose-800 dark:text-rose-300">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              <span><UiText value={"4. Emergency Medical Situations"} /></span>
            </h2>
            <p className="text-xs leading-relaxed text-rose-900/90 dark:text-rose-200/90">
              <UiText value={"If you believe you are experiencing a medical emergency, such as acute crushing chest pain, sudden severe difficulty breathing, stroke symptoms (facial drooping, arm weakness, slurred speech), uncontrolled hemorrhage, or thoughts of self-harm:"} /></p>
            <div className="p-3 bg-white dark:bg-[#070C18] rounded-xl border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
              🚨 <strong><UiText value={"DO NOT WAIT FOR SOFTWARE OR AI INTERPRETATION."} /></strong> <UiText value={"Immediately contact emergency medical services (911 in the US/Canada, 112 in Europe/India, 999 in the UK) or go to the nearest hospital Emergency Department."} /></div>
          </section>
        </div>
      )}

      {/* Footer Acknowledgments */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
        <div>
          <UiText value={"Last updated: November 2026 · MedLens AI Clinical Intelligence Architecture"} /></div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="hover:underline text-cyan-600 dark:text-cyan-400 cursor-pointer"
          >
            <UiText value={"Workstation Overview"} /></button>
          <span>·</span>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="hover:underline text-cyan-600 dark:text-cyan-400 cursor-pointer"
          >
            <UiText value={"Settings"} /></button>
        </div>
      </div>
    </div>
  );
};
