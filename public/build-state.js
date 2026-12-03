import {categories, presets} from './catalog.js';
import {lookup} from './engine.js';
export const defaultBudget=1000;
export function normalizeBudget(value) {
  if (!/^\d{1,5}$/.test(String(value??''))) return defaultBudget;
  const n=Number(value);
  return n>=300 && n<=10000?n:defaultBudget;
}
export function normalizeSelection(input) {
  return Object.fromEntries(Object.keys(categories).map(type=>[
    type, lookup.get(input?.[type])?.type===type?input[type]:presets.base[type]
  ]));
}
export function readState(search, saved) {
  const params=new URLSearchParams(search);
  if(params.get('config')==='1') {
    return {selection:normalizeSelection(Object.fromEntries(params)),budget:normalizeBudget(params.get('budget'))};
  }
  return {selection:normalizeSelection(saved?.selection),budget:normalizeBudget(saved?.budget)};
}
export function shareUrl(href, selection, budget) {
  const url=new URL(href);
  url.search=new URLSearchParams({config:'1', ...normalizeSelection(selection), budget:String(normalizeBudget(budget))}).toString();
  url.hash='';
  return url.toString();
}
export function remainingBudget(total, budget) {
  if(!Number.isSafeInteger(total)||total<0)return null;
  return normalizeBudget(budget)*100-total;
}
export function sortMatches(matches, mode) {
  return mode==='price'?[...matches].sort((a,b)=>a.total-b.total||b.score-a.score||a.id.localeCompare(b.id)):matches;
}


export const savedBuildLimit=6;
export function normalizeBuildName(value){
  if(typeof value!=='string')return '';
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  return name.length<=40?name:'';
}
export const buildNameKey=name=>normalizeBuildName(name).toLocaleLowerCase('es');
export function normalizeSavedBuilds(entries){
  const result=[];
  const names=new Set();
  if(!Array.isArray(entries))return result;
  for(const entry of entries.slice(0,50)){
    const name=normalizeBuildName(entry?.name);
    const key=buildNameKey(name);
    if(!name||names.has(key)||!entry?.selection||typeof entry.selection!=='object')continue;
    names.add(key);
    result.push({name,selection:normalizeSelection(entry.selection),budget:normalizeBudget(entry.budget)});
    if(result.length>=savedBuildLimit)break;
  }
  return result;
}
