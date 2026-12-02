import ts from '../artifacts/patient-refinement/tooling/node_modules/typescript/lib/typescript.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const files=[];
function walk(dir) { for(const e of fs.readdirSync(dir,{withFileTypes:true})) { const p=path.join(dir,e.name); if(e.isDirectory())walk(p); else if(p.endsWith('.tsx')&&!p.includes('visuals')&&!p.includes('UiText')) files.push(p); } }
walk('src/components'); files.push('src/App.tsx');
const catalog={}; const usages={};
const norm=s=>s.replace(/\s+/g,' ').trim();
const add=(text,file)=>{text=norm(text);if(!text||!/[A-Za-z]/.test(text)||text.length>2500)return;const k='text_'+crypto.createHash('sha256').update(text).digest('hex').slice(0,12);catalog[k]=text;(usages[k]??=[]).push(file);};
const attributes=new Set(['title','placeholder','aria-label','alt','label','description','emptyMessage','loadingMessage']);
for(const file of files) {
 let source=fs.readFileSync(file,'utf8'); if(source.includes("i18n/UiText"))continue;
 const sf=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX); const edits=[];
 const visit=n=>{
   if(ts.isJsxText(n)) {
     const text=norm(n.text);if(text&&/[A-Za-z]/.test(text)) { add(text,file);edits.push([n.getStart(sf),n.end,`<UiText value={${JSON.stringify(text)}} />`]); }
   } else if(ts.isJsxExpression(n)&&n.expression&&(!ts.isJsxAttribute(n.parent)||attributes.has(n.parent.name.getText(sf)))) {
     const ex=n.expression;
     if(!ts.isJsxAttribute(n.parent)&&!ts.isJsxSpreadChild?.(n)&& !ts.isJsxElement(ex)&&!ts.isJsxSelfClosingElement(ex)&&!ts.isJsxFragment(ex)) {
       // Do not consume expressions containing JSX: visit their child text instead.
       let hasJsx=false; const check=x=>{if(ts.isJsxElement(x)||ts.isJsxSelfClosingElement(x)||ts.isJsxFragment(x))hasJsx=true;else ts.forEachChild(x,check);}; check(ex);
       if(!hasJsx) { edits.push([n.getStart(sf),n.end,`<UiText value={${ex.getText(sf)}} />`]); return; }
     }
   } else if(ts.isJsxAttribute(n)&&attributes.has(n.name.getText(sf))&&n.initializer&&ts.isStringLiteral(n.initializer)) {
     add(n.initializer.text,file);edits.push([n.initializer.getStart(sf),n.initializer.end,`{ui(${JSON.stringify(n.initializer.text)})}`]);
   }
   ts.forEachChild(n,visit);
 };visit(sf);
 // Collect static copy in ternaries, configuration arrays, notification/error setters and tooltips.
 const collect=n=>{
  if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)) {
   const v=n.text;
   if((/[A-Za-z]{2,}/.test(v)&&(/\s/.test(v)||/^[A-Z][A-Za-z….-]+$/.test(v)))&&!/(?:className|import|from)/.test(n.parent.kind===ts.SyntaxKind.JsxAttribute?n.parent.name.getText(sf):'')&&!/^(?:https?:|\/|\.\.?\/|#|\w+:\w|image\/|application\/)/.test(v)&&!/(?:\b(?:px-|text-|bg-|flex|rounded|border-|dark:|gap-|items-|justify-|w-\d|h-\d|node_modules)\b)/.test(v))add(v,file);
  }
  ts.forEachChild(n,collect);
 }; collect(sf);
 // Edits preserve original source and logic; no generated printer rewrite.
 edits.sort((a,b)=>b[0]-a[0]);for(const [a,b,text] of edits)source=source.slice(0,a)+text+source.slice(b);
 if(edits.length){const rel=path.relative(path.dirname(file),'src/i18n/UiText').replaceAll('\\','/');source=`import { UiText, ui } from '${rel.startsWith('.')?rel:'./'+rel}';\n`+source;fs.writeFileSync(file,source);}
}
// Static data labels and existing semantic dictionary values also need catalog coverage.
for(const file of ['src/i18n/translations.ts','src/data/anatomicalSystems.ts','src/data/anatomicalMeshRegistry.ts']) {
 const sf=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
 const collect=n=>{if(ts.isStringLiteral(n)&&(/[A-Z]/.test(n.text)||n.text.includes(' '))&&!/(?:bg-|text-|border-|dark:|https?:|\.glb|^\/)/.test(n.text))add(n.text,file);ts.forEachChild(n,collect);};collect(sf);
}
fs.mkdirSync('src/i18n/locales',{recursive:true});
fs.writeFileSync('src/i18n/locales/en.json',JSON.stringify(catalog,null,2)+'\n');
fs.mkdirSync('artifacts/patient-refinement',{recursive:true});
fs.writeFileSync('artifacts/patient-refinement/string-audit.json',JSON.stringify(usages,null,2));
console.log(`Audited ${files.length} TSX files; ${Object.keys(catalog).length} unique candidate strings.`);

