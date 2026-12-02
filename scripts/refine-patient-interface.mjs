import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const backup = path.join(root,'artifacts/patient-refinement/source-before');
function change(file, fn) {
  const old = fs.readFileSync(file,'utf8');
  const dest = path.join(backup,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  if (!fs.existsSync(dest)) fs.writeFileSync(dest,old);
  fs.writeFileSync(file,fn(old));
}
const copy = {
  'Clinical Intelligence Workstation':'Your Health Overview',
  'Create Workstation Account':'Create Account', 'Create Clinical Account':'Create Your Health Account',
  'Sign in to Workstation':'Sign In to Your Health Account',
  'Sign In to Workstation':'Sign In to Your Health Account',
  'Workstation Authentication':'Sign In', 'Workstation Settings':'Settings',
  'Clinical Workstation':'Personal Health Workspace','Medical Workstation':'Personal Health Workspace',
  'Save to Workstation':'Save Report', 'Report Vault':'My Reports',
  'Biomarker Panel':'Your Health Results','Z-Anatomy 3D Atlas':'Interactive Human Anatomy',
  'Full Atlas':'Full Body','Report-Linked':'My Report','Educational Model':'General Anatomy',
  'Hepatic & Biliary':'Liver & Gallbladder','Renal & Urinary':'Kidneys & Urinary System',
  'Pulmonary':'Lungs & Breathing','Hematologic':'Blood Health','Endocrine':'Hormonal Health',
  'Neurological':'Brain & Nerves','Musculoskeletal':'Bones & Muscles','Metabolic & GI':'Digestion & Metabolism',
  'Immune & Lymphoid':'Immune System','AI Analysis':'My Analysis','Medical Insights':'Health Insights',
  'Sign In with Firebase':'Sign In','Genuine Firebase Authentication Protocol':'Your account is protected',
  'Authenticating with Firebase...':'Signing in…','Creating Firebase Account...':'Creating your account…',
  'Updating Passcode in Firebase...':'Updating your password…',
  'Check your inbox for a secure verification link from Firebase.':'Check your inbox for your verification link.',
  'We have transmitted a secure Firebase password reset email to':'We sent a password reset email to',
  'We have dispatched an automated Firebase verification email to':'We sent a verification email to',
  'Your MedLens AI passcode has been updated in Firebase Auth. You may now sign in':'Your password has been updated. You may now sign in',
  'Recent Cloud Firestore Activity':'Recent Activity','Database Activity':'Account Activity',
  'Synced securely with Cloud Firestore.':'Your changes have been saved.',
  'Report and all biomarker records purged from Cloud Firestore.':'Your report and its associated results have been deleted.',
  'Changes saved permanently to Cloud Firestore.':'Your changes have been saved.',
  'All personal diagnostic records purged from Cloud Firestore.':'Your reports have been deleted.',
  'Upload GLB/GLTF Asset':'Import Anatomy Model', 'Processing Model Asset...':'Preparing your model…',
  'PBR Medical Visualizer · Real Mesh Layers':'Explore the human body',
  'No Medical Report Loaded':'Start exploring your health',
  'Awaiting laboratory report':'Upload a report to see your results',
  'Search biomarker or organ...':'Search results or organs…',
  '3D Viewport Recovery Mode':'The anatomy view needs to reload',
  'Reload 3D Viewport':'Reload Anatomy','3D WebGL Context Interrupted':'The anatomy view was paused',
  'Graphics context was suspended. Click below to reinitialize the 3D stage.':'Reload the anatomy view to continue exploring.',
  'Reinitialize Viewport':'Reload Anatomy',
  'Please verify your email to ensure full account sovereignty.':'Please verify your email to use all account features.',
};
const files=[];
function scan(dir) { for(const e of fs.readdirSync(dir,{withFileTypes:true})) { const p=path.join(dir,e.name); if(e.isDirectory())scan(p); else if(p.endsWith('.tsx'))files.push(p); } }
scan('src/components'); files.push('src/App.tsx','src/data/anatomicalSystems.ts');
for(const file of files) change(file,s=>{ for(const [from,to] of Object.entries(copy)) s=s.split(from).join(to); return s; });
change('src/App.tsx',s=>{
  const a=s.indexOf('            {/* Live Cloud Firestore Status Monitor */}');
  const b=s.indexOf('            {/* Synthetic Demo Banner Notice */}',a);
  if(a<0||b<a)throw Error('Cannot locate status monitor');
  s=s.slice(0,a)+`            {user && dbStatus && !dbStatus.connected && (
              <div role="alert" className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
                {dbStatus.networkReachable ? 'Unable to connect to your saved reports. Please try again.' : 'Your internet connection appears to be unavailable.'}
              </div>
            )}

`+s.slice(b);
  s=s.replace('className="flex-1 p-4 lg:p-6"','className="patient-workspace flex-1 p-4 lg:p-6"');
  s=s.replace('className="flex items-center gap-1.5 overflow-x-auto pb-1"','className="system-filters flex flex-wrap items-center gap-2"');
  s=s.replaceAll('cursor-pointer whitespace-nowrap shrink-0','cursor-pointer whitespace-normal min-h-10');
  s=s.replace('<strong>SYNTHETIC CLINICAL DEMO:</strong> Anonymized simulated sample (SYNTH-9482). Zero patient health data is exposed.','<strong>Sample reports:</strong> Explore with example data. These are not your personal health results.');
  s=s.replace("{this.state.message || 'An unexpected rendering issue occurred in the 3D stage.'}","{'Unable to display the anatomy view. Please try reloading it.'}");
  return s;
});
change('src/components/layout/TopNav.tsx',s=>s.replace("{t(`nav.${activeRoute}`, ROUTE_TITLES[activeRoute])}","{activeRoute === 'overview' ? 'Your Health Overview' : t(`nav.${activeRoute}`, ROUTE_TITLES[activeRoute])}").replace("{activeReport ? `${activeReport.title} · ${formatReportDate(activeReport.reportDate)}` : t('common.workspaceDescription', 'Your personal medical workspace')}","{activeRoute === 'overview' ? 'Understand your reports. Explore your health.' : activeReport ? `${activeReport.title} · ${formatReportDate(activeReport.reportDate)}` : t('common.workspaceDescription', 'Your personal health workspace')}").replaceAll('className="truncate text-sm font-semibold"','className="text-sm font-semibold leading-relaxed"').replace('sticky top-0 z-30 flex min-h-16','patient-topnav sticky top-0 z-30 flex min-h-16').replace("{displayName}","{user?.displayName || 'My Account'}"));
change('src/components/dashboard/ParameterAnalysisPanel.tsx',s=>s.replace('Upload a laboratory PDF, clinical report image, CSV, or raw report text to extract\n            structured biomarkers and map them onto the 3D atlas.','Upload a medical report to understand your results and explore related anatomy.').replace('lg:max-h-[560px]','lg:max-h-[740px]'));
console.log(`Refined ${files.length} component/data files; previous source preserved under artifacts.`);
