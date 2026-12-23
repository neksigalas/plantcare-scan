import {careTranslations} from './care-translations.js';
import {uiTranslations} from './ui-translations.js';
const translations={...careTranslations,...uiTranslations};
const greek=/[\u0370-\u03ff\u1f00-\u1fff]/;
const keys=Object.keys(translations).filter(k=>k.length>=5&&greek.test(k)).sort((a,b)=>b.length-a.length);
const records=new WeakMap(),attrs=new WeakMap();
let lang='el';try{lang=localStorage.getItem('plantcare-language')==='en'?'en':'el'}catch{}
export const getLanguage=()=>lang;
export function translate(text,locale=lang){
 if(locale!=='en'||typeof text!=='string'||!greek.test(text))return text;
 if(Object.hasOwn(translations,text))return translations[text];
 let trimmed=text.trim();if(Object.hasOwn(translations,trimmed))return text.replace(trimmed,translations[trimmed]);
 let out=text;
 // Translate complete phrases, longest first, including paired care sentences and dynamic score/date labels.
 for(const k of keys)if(out.includes(k))out=out.split(k).join(translations[k]);
 return out;
}
function processText(n){
 const prior=records.get(n),v=n.nodeValue;
 if(prior&&v===prior.rendered){const next=lang==='en'?translate(prior.raw):prior.raw;if(v!==next)n.nodeValue=next;prior.rendered=next;return}
 if(!greek.test(v))return;
 const next=lang==='en'?translate(v):v;records.set(n,{raw:v,rendered:next});if(v!==next)n.nodeValue=next;
}
function processAttr(el,a){const val=el.getAttribute(a);if(val==null)return;let map=attrs.get(el);if(!map){map={};attrs.set(el,map)}const prior=map[a];if(prior&&val===prior.rendered){const next=lang==='en'?translate(prior.raw):prior.raw;if(next!==val)el.setAttribute(a,next);prior.rendered=next;return}if(!greek.test(val))return;const next=lang==='en'?translate(val):val;map[a]={raw:val,rendered:next};if(val!==next)el.setAttribute(a,next)}
function apply(root=document.body){
 if(root.nodeType===3){processText(root);return}if(!root.querySelectorAll)return;
 if(root.nodeType===1&&!['SCRIPT','STYLE'].includes(root.tagName)){for(const a of ['aria-label','placeholder','alt','title'])processAttr(root,a)}
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){return n.parentElement&&['SCRIPT','STYLE'].includes(n.parentElement.tagName)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}});
 for(let n=w.nextNode();n;n=w.nextNode())processText(n);
 for(const el of root.querySelectorAll('[aria-label],[placeholder],[alt],[title]'))for(const a of ['aria-label','placeholder','alt','title'])processAttr(el,a);
}
export function setLanguage(next){lang=next==='en'?'en':'el';try{localStorage.setItem('plantcare-language',lang)}catch{}document.documentElement.lang=lang;apply();const button=document.getElementById('language');if(button){button.textContent=lang==='el'?'EN':'EL';button.setAttribute('aria-label',lang==='el'?'English version':'Ελληνική έκδοση')}document.dispatchEvent(new CustomEvent('plantcare-language',{detail:lang}));}
export function initLanguage(){setLanguage(lang);new MutationObserver(m=>{for(const r of m){if(r.type==='characterData')processText(r.target);else if(r.type==='attributes')processAttr(r.target,r.attributeName);else for(const n of r.addedNodes)apply(n)}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','placeholder','alt','title']});document.getElementById('language').addEventListener('click',()=>setLanguage(lang==='en'?'el':'en'));}
