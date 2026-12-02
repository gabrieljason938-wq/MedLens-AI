import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { auth } from '../firebase';
import { ui } from './UiText';

const cache = new Map<string,Promise<string>>();
let owner = '';
/** Bounded session-only cache: never persist medical explanations in browser storage. */
async function translateText(source:string,language:string):Promise<string> {
 const currentOwner=auth.currentUser?.uid||'guest';
 if(owner!==currentOwner){cache.clear();owner=currentOwner;}
 const key=JSON.stringify([currentOwner,language,source]);
 if(cache.has(key))return cache.get(key)!;
 const task=(async()=>{
   const token=await auth.currentUser?.getIdToken();
   const response=await fetch('/api/translate/report',{
     method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},
     body:JSON.stringify({targetLanguage:language,data:{overallSummary:source,insights:[],parameters:[],followUpRecommendations:[]}}),
   });
   const data=await response.json();
   const translated=data?.translation?.overallSummary;
   if(!response.ok||typeof translated!=='string'||!translated.trim()||translated===source)throw Error('Translation unavailable');
   const numbers=(value:string)=>value.match(/\d+(?:[.,]\d+)*/g)||[];
   if(JSON.stringify(numbers(source))!==JSON.stringify(numbers(translated)))throw Error('Translation could not preserve the values');
   for(const abbreviation of ['HbA1c','ALT','AST','LDL','HDL','TSH','eGFR','mg/dL','mmol/L','g/dL','U/L']) {
     if(source.includes(abbreviation)&&!translated.includes(abbreviation))throw Error('Translation could not preserve medical terminology');
   }
   return translated;
 })();
 cache.set(key,task);
 if(cache.size>80)cache.delete(cache.keys().next().value!);
 task.catch(()=>cache.delete(key));
 return task;
}

/** The original remains available; failed translation is never presented as translated text. */
export function MedicalText({value}:{value:unknown}) {
 const {language,showOriginalEnglish}=useLanguage();
 const source=typeof value==='string'?value:'';
 const [translated,setTranslated]=useState('');const [loading,setLoading]=useState(false);const [failed,setFailed]=useState(false);const [original,setOriginal]=useState(false);
 useEffect(()=>{setTranslated('');setFailed(false);setOriginal(false);setLoading(false);},[source,language]);
 if(!source)return null;
 if(language==='en'||showOriginalEnglish)return <>{source}</>;
 const request=async()=>{
   setLoading(true);setFailed(false);const requestedLanguage=language;
   try{const result=await translateText(source,requestedLanguage);if(document.documentElement.lang===requestedLanguage)setTranslated(result);}
   catch{setFailed(true);}finally{setLoading(false);}
 };
 return <span className="medical-explanation">
   {translated&&!original?translated:source}
   <span className="block mt-2 text-[11px] text-slate-500 dark:text-slate-400" role="status">
     {failed?ui('Translation is unavailable. You can view the original explanation.'):!translated?ui('Original text'):null}
     <button type="button" disabled={loading} className="ml-2 text-cyan-700 dark:text-cyan-300 underline underline-offset-2 disabled:opacity-50"
       onClick={()=>translated?setOriginal(v=>!v):void request()}>{loading?ui('Loading...'):translated?ui(original?'Show Translation':'Original text'):ui('Translate explanation')}</button>
   </span>
 </span>;
}
