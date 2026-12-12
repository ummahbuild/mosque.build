import type {BuildingModel,BuildingSolid,Point3} from "./parametric-building";
const area=(points:number[][])=>Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0)/2);
export function solidVolume(s:BuildingSolid):number{
 if(s.kind==="extrusion")return Math.max(0,area(s.profile)-s.holes.reduce((sum,h)=>sum+area(h),0))*s.depth;
 const origin=s.vertices[0];let volume=0;
 for(const face of s.faces)for(let i=1;i<face.length-1;i++){
  const [a,b,c]=[face[0],face[i],face[i+1]].map(k=>s.vertices[k].map((v,j)=>v-origin[j]));
  volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
 }
 return Math.abs(volume);
}
export function solidPoints(s:BuildingSolid):Point3[]{
 if(s.kind==='faceted')return s.vertices;
 return [0,s.depth].flatMap(depth=>s.profile.map(([u,v])=>{
  const local=s.axis==='x'?[depth,u,v]:s.axis==='negative-y'?[u,-depth,v]:[u,v,depth];
  return local.map((n,i)=>n+s.origin[i]) as Point3;
 }));
}
export function buildingMeasurements(model:BuildingModel){
 return model.elements.map(e=>{
  const points=e.solids.flatMap(solidPoints),min=[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...points.map(p=>p[i])));
  const screen=e.role==='screen'?e.solids.filter(s=>s.kind==='extrusion'):[];
  const screenFaceM2=screen.reduce((sum,s)=>sum+area(s.profile),0),screenOpenM2=screen.reduce((sum,s)=>sum+s.holes.reduce((a,h)=>a+area(h),0),0);
  return {id:e.id,name:e.name,role:e.role,ifcClass:e.ifcClass,widthM:max[0]-min[0],depthM:max[1]-min[1],heightM:max[2]-min[2],volumeM3:e.solids.reduce((sum,s)=>sum+solidVolume(s),0),screenFaceM2,screenOpenM2,screenOpenPercent:screenFaceM2>0?100*screenOpenM2/screenFaceM2:null};
 });
}
export function buildingMeasurementsCsv(model:BuildingModel){
 const cell=(value:string|number)=>{let text=String(value);if(/^[\s]*[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 const rows:(string|number)[][]=[['mosque.build geometry schedule','executable conceptual model','metres / square metres / cubic metres'],['Basis','Per-element sums of modeled solids; holes deducted. Opening rows are void volumes.'],['Exclusions','No cross-element overlap union, material specification, wastage, reinforcement, connections, price or structural assessment.'],['Reference',model.parameters.precedentId??'No linked reference'],['Element ID','Name','IFC class','Role','Width m','Depth m','Height m','Solid / void volume m3','Screen face m2','Screen opening m2','Screen open %']];
 for(const r of buildingMeasurements(model))rows.push([r.id,r.name,r.ifcClass,r.role,...[r.widthM,r.depthM,r.heightM,r.volumeM3,r.screenFaceM2,r.screenOpenM2].map(n=>n.toFixed(6)),r.screenOpenPercent===null?'':r.screenOpenPercent.toFixed(3)]);
 return rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
