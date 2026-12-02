import React from 'react';
import { useTranslation } from 'react-i18next';
import i18n from './index';
import english from './locales/en.json';
import { patientCopy } from './patient-copy';

const normalize = (value:string) => value.replace(/\s+/g,' ').trim();
const keys = new Map(Object.entries(english).map(([key,text])=>[normalize(text),key]));
const languageIndex:Record<string,number>={ta:0,hi:1,te:2,ml:3};
const friendly:Record<string,string>={
  'Upload':'Upload Report','Analysis':'My Analysis','Insights':'Health Insights','Report Vault':'My Reports',
  'AI Analysis':'My Analysis','Medical Insights':'Health Insights','3D Anatomy Explorer':'3D Anatomy',
  'Workstation Settings':'Settings','Clinical Intelligence Workstation':'Your Health Overview',
  'Hepatic & Biliary':'Liver & Gallbladder','Renal & Urinary':'Kidneys & Urinary System','Pulmonary':'Lungs & Breathing',
  'Hematologic':'Blood Health','Endocrine':'Hormonal Health','Neurological':'Brain & Nerves','Musculoskeletal':'Bones & Muscles',
  'Metabolic & GI':'Digestion & Metabolism','Immune & Lymphoid':'Immune System','Biomarker Panel':'Your Health Results',
  'Full Atlas':'Full Body','Report-Linked':'My Report','Educational Model':'General Anatomy',
  'Workstation Email':'Email Address','Passcode':'Password','Create Passcode':'Password','Confirm Passcode':'Confirm Password',
  'Sign in to Workstation':'Sign In to Your Health Account','Create Clinical Account':'Create Your Health Account',
  'PBR Medical Visualizer · Real Mesh Architecture':'Explore your reports and the human body',
  'PLATFORM ARCHITECTURE':'Designed for your health',
  'Multi-Modal Report Ingestion':'Upload Your Reports',
  'Spatial 3D Anatomical Mapping':'Explore Related Anatomy',
  'Contextual Clinical Synthesis':'Understand Your Results',
  'Longitudinal Trend Analysis':'Follow Changes Over Time',
  'Physician Discussion Guides':'Prepare for Your Appointment',
  'Zero-Knowledge Privacy Architecture':'Manage Your Privacy',
  'FOUR-PHASE WORKFLOW':'Four simple steps',
  'Grounded Non-Diagnostic Medical AI Architecture:':'About these explanations:',
  'Grounding biochemical data, matching physiological mechanisms, and structuring consultation questions.':'Preparing explanations based on the results in your report.',
  'Gemini 4 Hydrogen Active':'Preparing your insights',
  'Patient-Friendly Synthesis':'Simple Explanation',
  'Technical Pathophysiological Synthesis':'Detailed Explanation',
  'Detailed Technical Mode':'More Detail',
  'Patient-Friendly Mode':'Simple Explanation',
  'Access multimodal report analysis and 3D Z-Anatomy spatial synthesis.':'Understand your reports and explore related anatomy.',
  'Begin intelligent biomarker correlation with your personal medical records.':'Keep your reports together and understand your results.',
  '3D Structure Unavailable in Model Asset':'This structure is not available in the anatomy view',
  'Authentication Required':'Please Sign In',
  'Exit to Landing Page':'Back to Home',
  'Public Portal':'Home',
  'Report Biomarkers':'Report Results',
  'Biomarkers':'Results',
  'Flagged':'Outside Range',
  'Ref:':'Reference:',
  'Focus 3D':'View in 3D',
  'Anatomical Inspector':'About This Organ',
  'Technical details':'More information',
};
const friendlyByCase=new Map(Object.entries(friendly).map(([key,text])=>[key.toLowerCase(),text]));
const patientByCase=new Map(Object.entries(patientCopy).map(([key,text])=>[key.toLowerCase(),text]));

const warnedMissingKeys = new Set<string>();

/** UI-only catalog lookup. No DOM mutation or rewriting of stored report data. */
export function ui<T>(value:T):T {
 if(typeof value!=='string') return value;
 let text=normalize(value.replace(/&(copy|amp|lt|gt|nbsp|quot|apos);/g,(_,entity:string)=>({copy:'©',amp:'&',lt:'<',gt:'>',nbsp:' ',quot:'"',apos:"'"}[entity]||'')));
 const replacement=friendly[text]||friendlyByCase.get(text.toLowerCase());
 text=replacement||text;
 // Keep provider errors in development tools; never display their raw implementation details.
 if(/(?:FirebaseError|Firebase: Error|auth\/[\w-]+|permission-denied|GEMINI_API_KEY|HTTP\s+[45]\d\d|API key|ECONNREFUSED|Firestore.*(?:error|failed)|Request failed with status)/i.test(text))text='Unable to complete this action. Please try again.';
 const lang=i18n.resolvedLanguage||i18n.language;
 const curated=(patientCopy[text]||patientByCase.get(text.toLowerCase()))?.[languageIndex[lang]];
 if(curated)return curated as T;
 const key=keys.get(text);
 if (import.meta.env?.DEV && lang && lang !== 'en' && !key && text.length > 2 && /[a-zA-Z]{3,}/.test(text)) {
  const warnId = `${lang}:${text}`;
  if (!warnedMissingKeys.has(warnId)) {
   warnedMissingKeys.add(warnId);
   console.debug(`[i18n] Missing interface key (${lang}):`, text);
  }
 }
 return (key?i18n.t(key,{ns:'interface',defaultValue:text}):replacement||value) as T;
}

/** Returning text directly preserves native option, table, SVG and accessibility semantics. */
export function UiText({value}:{value:unknown}) {
 useTranslation('interface');
 if(typeof value==='string')return <>{ui(value)}{' '}</>;
 if(typeof value==='number'||React.isValidElement(value)||value==null||typeof value==='boolean')return value as React.ReactNode;
 if(Array.isArray(value))return <>{value.map((v,i)=><UiText key={i} value={v}/>)}</>;
 return null;
}

export function LocalizationNotice(){
 const {i18n:instance}=useTranslation();
 if(instance.language==='en')return null;
 return <p role="status" className="localization-notice px-4 py-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-900">{ui('Some descriptions are shown in their original language while translation is unavailable.')}</p>;
}
