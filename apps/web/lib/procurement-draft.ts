export const PROCUREMENT_KEY = "mosque-build.procurement.v1";
export const PROCUREMENT_HANDOFF_KEY = "mosque-build.marketplace-handoff.v1";
export const PROCUREMENT_SCHEMA = "mosque.build/procurement-draft@1";
export const marketplaceRegions = {
  global:{label:"Global search",amazon:"www.amazon.com"},us:{label:"United States",amazon:"www.amazon.com"},
  gb:{label:"United Kingdom",amazon:"www.amazon.co.uk"},ca:{label:"Canada",amazon:"www.amazon.ca"},
  au:{label:"Australia",amazon:"www.amazon.com.au"},de:{label:"Germany",amazon:"www.amazon.de"},
  ae:{label:"United Arab Emirates",amazon:"www.amazon.ae"},sa:{label:"Saudi Arabia",amazon:"www.amazon.sa"},
} as const;
export type MarketplaceRegion = keyof typeof marketplaceRegions;
export type ProcurementDraft = {schema:typeof PROCUREMENT_SCHEMA;compare:string[];pack:string[];region:string;marketRegion:MarketplaceRegion;quantity:string;notes:string};
export type ProcurementHandoff = {query:string;category:string;quantity:string;notes:string};
type StoragePort = Pick<Storage,"getItem"|"setItem"|"removeItem">;
export const emptyProcurementDraft = ():ProcurementDraft => ({schema:PROCUREMENT_SCHEMA,compare:[],pack:[],region:"",marketRegion:"global",quantity:"",notes:""});
const object = (x:unknown):x is Record<string,unknown> => !!x && typeof x === "object" && !Array.isArray(x);
function text(value:unknown,max:number) {
  if(value===undefined)return "";
  if(typeof value!=="string"||value.length>max)throw new Error("Unsupported or oversized saved text.");
  return value;
}
export function parseProcurementDraft(raw:string|null, knownIds:readonly string[]):ProcurementDraft {
  if(raw===null)return emptyProcurementDraft();
  try {
    if(raw.length>100_000)throw new Error();
    const x:unknown=JSON.parse(raw);
    if(!object(x)||(x.schema!==undefined&&x.schema!==PROCUREMENT_SCHEMA))throw new Error();
    const ids=(value:unknown,max:number)=>{
      if(value===undefined)return [];
      if(!Array.isArray(value)||value.length>1000)throw new Error();
      return [...new Set(value.filter((id):id is string=>typeof id==="string"&&knownIds.includes(id)))].slice(0,max);
    };
    return {schema:PROCUREMENT_SCHEMA,compare:ids(x.compare,3),pack:ids(x.pack,knownIds.length),region:text(x.region,180),marketRegion:typeof x.marketRegion==="string"&&Object.hasOwn(marketplaceRegions,x.marketRegion)?x.marketRegion as MarketplaceRegion:"global",quantity:text(x.quantity,2000),notes:text(x.notes,10000)};
  } catch {throw new Error("The saved sourcing plan could not be read. Its original record has been kept. Download your original records from My project before repairing or replacing it.")}
}
export function readProcurementDraft(storage:Pick<Storage,"getItem">,knownIds:readonly string[]) {
  const raw=storage.getItem(PROCUREMENT_KEY);
  return {raw,draft:parseProcurementDraft(raw,knownIds)};
}
export function saveProcurementDraft(storage:Pick<Storage,"getItem"|"setItem">,draft:ProcurementDraft,expected:string|null|undefined) {
  if(expected===undefined)throw new Error("The saved sourcing plan has not been read. Export your changes before reloading.");
  if(storage.getItem(PROCUREMENT_KEY)!==expected)throw new Error("Another tab changed the saved sourcing plan. Export your changes, then reload to compare. The newer plan has not been replaced.");
  const raw=JSON.stringify(draft);storage.setItem(PROCUREMENT_KEY,raw);return raw;
}
export function parseProcurementHandoff(raw:string|null,categories:readonly string[]):ProcurementHandoff|null {
  if(raw===null)return null;
  try {
    if(raw.length>100_000)throw new Error();
    const x:unknown=JSON.parse(raw);
    if(!object(x)||typeof x.query!=="string"||!x.query.trim())throw new Error();
    return {query:text(x.query,300),category:typeof x.category==="string"&&categories.includes(x.category)?x.category:"All",quantity:text(x.quantity,2000),notes:text(x.notes,10000)};
  } catch {throw new Error("The incoming sourcing brief could not be read. Your current plan has not changed. Return to the library or design planner and prepare the brief again.")}
}
export function applyProcurementHandoff(storage:StoragePort,draft:ProcurementDraft,expectedDraft:string|null|undefined,expectedHandoff:string,handoff:ProcurementHandoff) {
  if(storage.getItem(PROCUREMENT_HANDOFF_KEY)!==expectedHandoff)throw new Error("The incoming brief changed in another tab. Reload to review the latest brief before using it.");
  const next={...draft,quantity:handoff.quantity,notes:handoff.notes};
  // Save first: a quota failure must not consume the only incoming copy.
  const raw=saveProcurementDraft(storage,next,expectedDraft);
  let cleared=false;
  try {if(storage.getItem(PROCUREMENT_HANDOFF_KEY)===expectedHandoff){storage.removeItem(PROCUREMENT_HANDOFF_KEY);cleared=true}} catch { /* The draft is saved; report that the pending copy remains. */ }
  return {draft:next,raw,cleared};
}
export function dismissProcurementHandoff(storage:Pick<Storage,"getItem"|"removeItem">,expected:string) {
  if(storage.getItem(PROCUREMENT_HANDOFF_KEY)!==expected)throw new Error("The incoming brief changed in another tab. Reload to review it before dismissing.");
  storage.removeItem(PROCUREMENT_HANDOFF_KEY);
}
export function canExportProcurement(draft:ProcurementDraft) {return draft.pack.length>0||!!draft.quantity.trim()||!!draft.notes.trim()}
export function procurementBrief<T extends {id:string}>(draft:ProcurementDraft,records:readonly T[]) {
  if(!canExportProcurement(draft))throw new Error("Add a quantity, requirement or supplier record before exporting.");
  return {schemaVersion:"mosque.build/procurement-scope@1",status:"executable",exportedAt:new Date().toISOString(),notice:"Planning brief only. No quote, order, approval, availability or supplier commitment.",deliveryRegion:draft.region||"Not specified",quantityOrScope:draft.quantity||"Not specified",requirements:draft.notes||"Not specified",records:records.filter(item=>draft.pack.includes(item.id))};
}
export function marketplaceLinks(search:string,region:MarketplaceRegion) {
  // Also guard callers restoring older or externally supplied selections.
  const selected=Object.hasOwn(marketplaceRegions,region)?marketplaceRegions[region]:marketplaceRegions.global;
  return [
    {id:"amazon",label:"Amazon",mark:"a",href:`https://${selected.amazon}/s?k=${encodeURIComponent(search)}`},
    {id:"temu",label:"Temu",mark:"t",href:`https://www.temu.com/search_result.html?search_key=${encodeURIComponent(search)}`},
    {id:"ebay",label:"eBay",mark:"e",href:`https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(search)}`},
    {id:"alibaba",label:"Alibaba",mark:"A",href:`https://www.alibaba.com/trade/search?SearchText=${encodeURIComponent(search)}`},
  ];
}
