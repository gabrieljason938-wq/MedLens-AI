import fs from 'node:fs';
import { translations } from '../src/i18n/translations';
import { patientCopy } from '../src/i18n/patient-copy';
const english = JSON.parse(fs.readFileSync('src/i18n/locales/en.json','utf8')) as Record<string,string>;
const languages = ['ta','hi','te','ml'] as const;
function flatten(value:any,prefix='',out:Record<string,string>={}) {for(const [k,v] of Object.entries(value)) {const key=prefix?`${prefix}.${k}`:k;if(typeof v==='string')out[key]=v;else if(v&&typeof v==='object')flatten(v,key,out);}return out;}
const base=flatten(translations.en);
for(const [index,lang] of languages.entries()) {
 const values=flatten(translations[lang]);const dictionary:Record<string,string>={};
 const reverse=new Map(Object.entries(base).map(([key,value])=>[value,values[key]]));
 for(const [key,text] of Object.entries(english)){ const translated=patientCopy[text]?.[index]||reverse.get(text);if(translated&&translated!==text)dictionary[key]=translated; }
 fs.writeFileSync(`src/i18n/locales/${lang}.json`,JSON.stringify(dictionary,null,2)+'\n');
 console.log(`${lang}: ${Object.keys(dictionary).length}/${Object.keys(english).length} candidate strings translated`);
}
