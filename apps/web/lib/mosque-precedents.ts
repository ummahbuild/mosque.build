import records from "../data/mosque-precedents.json";
import images from "../data/architecture-image-references.json";
import {applyBuildingPreset,buildingPresets,buildingErrors,defaultBuildingComponents,componentLabels,arcadeLabels,type BuildingParameters,type BuildingComponents} from "./parametric-building";
export const mosquePrecedents=records;
export type MosquePrecedent=typeof records[number];
export function precedentImage(id:string){const p=records.find(r=>r.id===id);return p?.imageLineageId?images.find(i=>i.lineageId===p.imageLineageId):undefined;}
export function filterMosquePrecedents(query:string,country="all",typology="all"){
  const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase();
  const words=normalize(query.trim()).split(/\s+/).filter(Boolean);
  return records.filter(r=>(country==="all"||r.country===country)&&(typology==="all"||r.typology===typology)&&words.every(w=>normalize([r.name,r.place,r.country,r.typology,r.facts,...r.designLessons].join(" ")).includes(w)));
}
/** A reference changes design choices only after review; it never supplies surveyed dimensions. */
export function applyMosquePrecedent(parameters:BuildingParameters,id:string):BuildingParameters {
  const reference=records.find(r=>r.id===id);if(!reference)throw new Error("Choose a known mosque reference.");
  const next=applyBuildingPreset(parameters,reference.presetId);
  const components={...defaultBuildingComponents(next.presetId),...reference.componentPatch} as BuildingComponents;
  const result={...next,components,precedentId:reference.id};
  const errors=buildingErrors(result);if(errors.length)throw new Error(errors.join(" "));
  return result;
}
export function componentChangeSummary(before:BuildingParameters,after:BuildingParameters){
  const a=before.components??defaultBuildingComponents(before.presetId),b=after.components??defaultBuildingComponents(after.presetId);
  return [before.presetId!==after.presetId?`Starting point: ${buildingPresets.find(p=>p.id===after.presetId)?.name??after.presetId}`:"",before.roof!==after.roof?`Roof: ${before.roof} → ${after.roof}`:"",before.arcade!==after.arcade?`Arrival arcade: ${after.arcade?"on":"off"}`:"",...Object.keys({...a,...b}).filter(key=>a[key as keyof BuildingComponents]!==b[key as keyof BuildingComponents]).map(key=>`${componentLabels[key as keyof typeof componentLabels]??arcadeLabels[key as keyof typeof arcadeLabels]??({columnProfile:"Column section",archProfile:"Arcade profile",screenPattern:"Screen pattern"} as Record<string,string>)[key]}: ${a[key as keyof BuildingComponents]??"automatic"} → ${b[key as keyof BuildingComponents]??"automatic"}`)].filter(Boolean);
}
