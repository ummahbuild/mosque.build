/** Renderer-neutral component choices. Dimensions are design inputs, never monument measurements. */
export type BuildingComponents = {
  courtDepthM:number; porticoDepthM:number; columnRows:number; columnRadiusM:number;
  columnProfile:"round"|"octagonal"|"square"; archProfile:"segmental"|"pointed"|"lintel"|"circular-segment"|"two-centred";
  archRiseRatio?:number; archSpringM?:number; archBandM?:number;
  screenPattern:"none"|"square"|"diamond"; screenCells:number;
  roofLightRows:number; roofLightRadiusM:number;
};
export const componentLimits={courtDepthM:[0,30,.5],porticoDepthM:[2,8,.1],columnRows:[0,6,1],columnRadiusM:[.12,.5,.01],screenCells:[2,8,1],roofLightRows:[0,4,1],roofLightRadiusM:[.15,.6,.05]} as const;
export const componentLabels:Record<keyof typeof componentLimits,string>={courtDepthM:"Courtyard depth (m)",porticoDepthM:"Covered arrival depth (m)",columnRows:"Interior column rows",columnRadiusM:"Column half-width / radius (m)",screenCells:"Screen cells per direction",roofLightRows:"Roof-light rows and columns",roofLightRadiusM:"Roof-light radius (m)"};
export function defaultBuildingComponents(presetId:string):BuildingComponents {
  return {courtDepthM:["maghrebi-court","mughal-garden-court"].includes(presetId)?8:0,porticoDepthM:3.8,columnRows:["community-hypostyle","maghrebi-court"].includes(presetId)?2:0,columnRadiusM:.22,columnProfile:"round",archProfile:"segmental",screenPattern:"none",screenCells:4,roofLightRows:0,roofLightRadiusM:.3};
}
export const arcadeLimits={archRiseRatio:[.15,2,.05],archSpringM:[2,4,.1],archBandM:[.08,.4,.01]} as const;
export const arcadeLabels={archRiseRatio:"Rise / half-span ratio",archSpringM:"Springing height (m)",archBandM:"Band edge offset (m)"};
export const isCircularArcade=(c:BuildingComponents)=>c.archProfile==="circular-segment"||c.archProfile==="two-centred";
export function componentErrors(value:unknown):string[] {
  if(!value||typeof value!=="object"||Array.isArray(value))return ["Component settings must be an object."];
  const c=value as BuildingComponents,errors:string[]=[];
  for(const [key,[min,max]] of Object.entries(componentLimits)){const n=c[key as keyof typeof componentLimits];if(typeof n!=="number"||!Number.isFinite(n)||n<min||n>max)errors.push(`${componentLabels[key as keyof typeof componentLimits]}: enter a value from ${min} to ${max}.`);}
  for(const key of ["columnRows","screenCells","roofLightRows"] as const)if(!Number.isInteger(c[key]))errors.push(`${componentLabels[key]} must be a whole number.`);
  if(!["round","octagonal","square"].includes(c.columnProfile))errors.push("Choose a supported column section.");
  if(!["segmental","pointed","lintel","circular-segment","two-centred"].includes(c.archProfile))errors.push("Choose a supported arcade profile.");
  if(!["none","square","diamond"].includes(c.screenPattern))errors.push("Choose a supported screen pattern.");
  if(typeof c.courtDepthM==="number"&&c.courtDepthM>0&&c.courtDepthM<2)errors.push("Use zero for no courtyard, or a courtyard depth of at least 2 m.");
  for(const [key,[min,max]] of Object.entries(arcadeLimits)){const n=c[key as keyof typeof arcadeLimits];if(n!==undefined&&(typeof n!=="number"||!Number.isFinite(n)||n<min||n>max))errors.push(`${arcadeLabels[key as keyof typeof arcadeLimits]}: enter a value from ${min} to ${max}.`);}
  if(isCircularArcade(c)){const ratio=c.archRiseRatio??(c.archProfile==="two-centred"?1.2:.3);if(c.archProfile==="circular-segment"&&ratio>1)errors.push("A circular segment needs a rise / half-span ratio of 1 or less.");if(c.archProfile==="two-centred"&&ratio<=1)errors.push("A pointed two-centred arch needs a rise / half-span ratio greater than 1.");}
  return errors;
}
export function cleanBuildingComponents(value:BuildingComponents):BuildingComponents {
  return Object.fromEntries([...Object.keys(defaultBuildingComponents("")),...Object.keys(arcadeLimits).filter(key=>value[key as keyof BuildingComponents]!==undefined)].map(key=>[key,value[key as keyof BuildingComponents]])) as BuildingComponents;
}
export const componentRecipes=[
  {id:"column-field",name:"Hypostyle column field",description:"Two editable rows inside the hall; coordinate every column with prayer rows and sightlines.",patch:{columnRows:2,columnProfile:"round"}},
  {id:"timber-section",name:"Octagonal post study",description:"A geometric post section for craft and connection review; no timber grade or capacity is implied.",patch:{columnRows:3,columnProfile:"octagonal"}},
  {id:"open-court",name:"Open courtyard",description:"An 8 m design starting point connected to the arrival edge; edit its depth for your site.",patch:{courtDepthM:8}},
  {id:"deep-arrival",name:"Deep arrival canopy",description:"Increase the covered threshold to 5 m; also enable the arrival arcade.",patch:{porticoDepthM:5}},
  {id:"pointed-arcade",name:"Pointed arcade",description:"Change the portal profile while preserving bay spacing. This is geometric form, not a structural arch design.",patch:{archProfile:"pointed"}},
  {id:"straight-lintel",name:"Post-and-lintel arrival",description:"A straight member above the arrival columns; connections and spans need engineering.",patch:{archProfile:"lintel"}},
  {id:"square-screen",name:"Square pierced screen",description:"Add perforated panels within the side-window openings; opening sizes are not airflow or safety ratings.",patch:{screenPattern:"square",screenCells:4}},
  {id:"diamond-screen",name:"Diamond pierced screen",description:"Use a diagonal aperture grid within each side window; establish craft context separately.",patch:{screenPattern:"diamond",screenCells:4}},
  {id:"roof-light-grid",name:"Roof-light grid",description:"Nine actual circular holes in a flat deck. Glazing, drainage, glare and weatherproofing are not modeled.",patch:{roofLightRows:3,roofLightRadiusM:.3}},
] as const;

import type {FloorPlanState, PlanSpace} from "./floor-plan-workspace";
/** Portable, metre-based geometry. X/Y are plan axes; Z is elevation. */
export const BUILDING_SCHEMA = "mosque.build/parametric-building@1" as const;
export const BUILDING_KEY = "mosque-build.parametric-building.v1";
export const buildingPresets = [
  {id:"community-hypostyle", name:"Hypostyle hall", lineageId:"hypostyle-courtyard", roof:"flat", arcade:true},
  {id:"maghrebi-court", name:"Maghrebi courtyard", lineageId:"maghrebi-kairouan-court", roof:"flat", arcade:true},
  {id:"swahili-threshold", name:"Swahili veranda", lineageId:"swahili-coral-lime", roof:"pitched", arcade:true},
  {id:"mughal-garden-court", name:"Mughal court study", lineageId:"indo-islamic-courtyard-screen", roof:"dome", arcade:true},
  {id:"ottoman-central", name:"Ottoman central volume", lineageId:"ottoman-central-dome", roof:"dome", arcade:true},
  {id:"contemporary-local", name:"Contemporary hall", lineageId:"pattern-first-contemporary", roof:"flat", arcade:false},
] as const;
export type BuildingParameters = {
  schema:typeof BUILDING_SCHEMA; presetId:string; widthM:number; depthM:number;
  heightM:number; wallM:number; slabM:number; doorWidthM:number; doorHeightM:number;
  bays:number; domeRiseM:number; roof:"flat"|"pitched"|"dome"; arcade:boolean;
  referenceNotes:string; components?:BuildingComponents; precedentId?:string;
};
export type Point2 = [number,number];
export type Point3 = [number,number,number];
export type Extrusion = {kind:"extrusion"; profile:Point2[]; holes:Point2[][]; origin:Point3; axis:"z"|"negative-y"|"x"; depth:number};
export type FacetedSolid = {kind:"faceted"; vertices:Point3[]; faces:number[][]};
export type BuildingSolid = Extrusion|FacetedSolid;
export type BuildingElement = {id:string; name:string; ifcClass:"IfcWall"|"IfcSlab"|"IfcRoof"|"IfcColumn"|"IfcBeam"|"IfcPlate"|"IfcOpeningElement"; role:"wall"|"floor"|"roof"|"column"|"arch"|"screen"|"opening"; solids:BuildingSolid[]; hostId?:string};
export type BuildingModel = {schema:typeof BUILDING_SCHEMA; units:"m"; status:"executable"; parameters:BuildingParameters; elements:BuildingElement[]; grossHallAreaM2:number; internalHallAreaM2:number};
export const defaultBuilding = ():BuildingParameters => ({schema:BUILDING_SCHEMA,presetId:"ottoman-central",widthM:24,depthM:28,heightM:5.4,wallM:.3,slabM:.25,doorWidthM:2.4,doorHeightM:2.8,bays:5,domeRiseM:5,roof:"dome",arcade:true,referenceNotes:""});
export const buildingLimits = {
  widthM:[10,60,.5],depthM:[10,80,.5],heightM:[3.2,12,.1],wallM:[.15,.8,.05],slabM:[.15,.6,.05],
  doorWidthM:[.9,5,.1],doorHeightM:[2,4,.1],bays:[3,9,1],domeRiseM:[1,12,.1],
} as const;
const fieldNames:Record<keyof typeof buildingLimits,string>={widthM:"Hall width",depthM:"Hall depth",heightM:"Wall height",wallM:"Wall thickness",slabM:"Slab / shell thickness",doorWidthM:"Door width",doorHeightM:"Door height",bays:"Bay count",domeRiseM:"Dome rise"};
export function buildingErrors(value:unknown):string[] {
  if(!value || typeof value!=="object") return ["Building settings are missing."];
  const p=value as BuildingParameters, errors:string[]=[];
  if(p.schema!==BUILDING_SCHEMA) errors.push("Unsupported building file version.");
  if(!buildingPresets.some(x=>x.id===p.presetId)) errors.push("Choose a supported template.");
  for(const [key,[min,max]] of Object.entries(buildingLimits)) {
    const n=p[key as keyof typeof buildingLimits];
    if(typeof n!=="number" || !Number.isFinite(n) || n<min || n>max) errors.push(`${fieldNames[key as keyof typeof buildingLimits]}: enter a number between ${min} and ${max}${key==="bays"?"":" m"}.`);
  }
  if(!Number.isInteger(p.bays)) errors.push("Bay count must be a whole number.");
  if(!["flat","pitched","dome"].includes(p.roof)) errors.push("Choose a roof form.");
  if(typeof p.arcade!=="boolean") errors.push("Arcade selection is missing.");
  if(typeof p.referenceNotes!=="string" || p.referenceNotes.length>2000) errors.push("Reference notes must be 2,000 characters or fewer.");
  if([p.doorHeightM,p.heightM].every(n=>typeof n==="number"&&Number.isFinite(n))&&p.doorHeightM>p.heightM-.4) errors.push("Keep at least 0.4 m above the doorway in this study.");
  if([p.doorWidthM,p.widthM,p.wallM].every(n=>typeof n==="number"&&Number.isFinite(n))&&p.doorWidthM>p.widthM-2*p.wallM-1) errors.push("The doorway must fit between the side walls.");
  if(p.components!==undefined){errors.push(...componentErrors(p.components));if(p.components&&p.components.roofLightRows>0&&p.roof!=="flat")errors.push("Roof lights are supported on the flat deck only. Set roof-light rows to zero before changing roof form.");}
  const c=p.components??defaultBuildingComponents(p.presetId);
  if(c&&componentErrors(c).length===0&&c.columnRows>0&&[p.widthM,p.depthM,p.wallM,p.bays].every(Number.isFinite)){
    if(p.widthM/p.bays-c.columnRadiusM<=p.wallM||p.depthM/(c.columnRows+1)-c.columnRadiusM<=p.wallM)errors.push("The column grid intersects the walls. Reduce column size or rows/bays, or enlarge the hall.");
    if(c.roofLightRows>0){
      let blocked=false;
      for(let row=1;row<=c.columnRows;row++)for(let col=1;col<p.bays;col++)for(let r=1;r<=c.roofLightRows;r++)for(let k=1;k<=c.roofLightRows;k++){
        const dx=p.widthM*(col/p.bays-k/(c.roofLightRows+1)),dy=p.depthM*(row/(c.columnRows+1)-r/(c.roofLightRows+1));
        const clearance=c.columnRadiusM*(c.columnProfile==="square"?Math.SQRT2:1)+c.roofLightRadiusM;
        if(Math.hypot(dx,dy)<clearance)blocked=true;
      }
      if(blocked)errors.push("A column obstructs a roof-light opening. Change the column grid, roof-light grid or radii before applying.");
    }
  }
  if(p.arcade&&c&&componentErrors(c).length===0&&isCircularArcade(c)&&[p.widthM,p.bays,p.heightM].every(Number.isFinite)){
    const bay=(p.widthM-.6)/p.bays,band=c.archBandM??.2,a=bay/2-band,rise=a*(c.archRiseRatio??(c.archProfile==="two-centred"?1.2:.3));
    if(a<.1)errors.push("The arch band leaves too little clear span. Reduce its offset or use fewer bays.");
    if((c.archSpringM??2.3)+rise+band>p.heightM-.05)errors.push("The arch crown does not fit below the roof. Lower springing or rise, add bays, or raise the wall height.");
  }
  if(p.precedentId!==undefined&&(typeof p.precedentId!=="string"||!/^[a-z0-9-]{1,80}$/.test(p.precedentId)))errors.push("Invalid precedent reference.");
  return errors;
}
export function safeBuilding(value:unknown):BuildingParameters|null {
  if(buildingErrors(value).length) return null;
  // Drop unknown fields from imported project data.
  const p=value as BuildingParameters;
  return {...Object.fromEntries(Object.keys(defaultBuilding()).map(key=>[key,p[key as keyof BuildingParameters]])),...(p.components?{components:cleanBuildingComponents(p.components)}:{}),...(p.precedentId?{precedentId:p.precedentId}:{})} as BuildingParameters;
}
export function applyBuildingPreset(p:BuildingParameters,id:string):BuildingParameters {
  const preset=buildingPresets.find(x=>x.id===id);
  if(!preset) return p;
  const {precedentId:_reference,...base}=p;return {...base,presetId:id,roof:preset.roof,arcade:preset.arcade,components:defaultBuildingComponents(id)};
}
export function buildingLayout(p:BuildingParameters) {
  const c=p.components??defaultBuildingComponents(p.presetId),hasCourt=c.courtDepthM>0;
  const arrivalDepthM=p.arcade?c.porticoDepthM:0;
  return {hasCourt,arrivalDepthM,courtDepthM:c.courtDepthM,courtStartM:p.depthM+arrivalDepthM,totalDepthM:p.depthM+arrivalDepthM+c.courtDepthM};
}
const rect=(w:number,d:number):Point2[]=>[[0,0],[w,0],[w,d],[0,d]];
const extrusion=(profile:Point2[],depth:number,origin:Point3,axis:Extrusion["axis"]="z",holes:Point2[][]=[]):Extrusion=>({kind:"extrusion",profile,holes,origin,axis,depth});
const box=(x:number,y:number,z:number,w:number,d:number,h:number)=>extrusion(rect(w,d),h,[x,y,z]);
const circle=(r:number,cx=0,cy=0):Point2[]=>Array.from({length:48},(_,i)=>[cx+r*Math.cos(i*Math.PI/24),cy+r*Math.sin(i*Math.PI/24)]);

/** Circular arcs sampled to at most 2 mm chord deviation, in metres. No structural inference. */
export function circularArchCurve(profile:"circular-segment"|"two-centred",a:number,rise:number):Point2[]{
  if(!Number.isFinite(a)||!Number.isFinite(rise)||a<=0||rise<=0||a>60||rise>120||!["circular-segment","two-centred"].includes(profile)||profile==="circular-segment"&&rise>a||profile==="two-centred"&&rise<=a)throw new Error("Invalid circular arch proportions.");
  const sample=(radius:number,start:number,end:number,cx:number,cy:number)=>{
    const maxAngle=2*Math.acos(Math.max(-1,Math.min(1,1-.002/radius))),count=Math.max(4,Math.ceil(Math.abs(end-start)/maxAngle));
    if(count>2048)throw new Error("Arch sampling limit exceeded.");
    return Array.from({length:count+1},(_,i)=>{const angle=start+(end-start)*i/count;return [cx+radius*Math.cos(angle),cy+radius*Math.sin(angle)] as Point2;});
  };
  let points:Point2[];
  if(profile==="circular-segment"){
    const radius=(a*a+rise*rise)/(2*rise),cy=rise-radius,start=Math.atan2(-cy,a);
    // Split at the crown so the exact rise is always represented.
    const right=sample(radius,start,Math.PI/2,0,cy);points=[...right,...right.slice(0,-1).toReversed().map(([x,y])=>[-x,y] as Point2)];
  }else{
    const radius=(a*a+rise*rise)/(2*a),center=radius-a;
    const right=sample(radius,0,Math.atan2(rise,center),-center,0);points=[...right,...right.slice(0,-1).toReversed().map(([x,y])=>[-x,y] as Point2)];
  }
  points[0]=[a,0];points[points.length-1]=[-a,0];points[(points.length-1)/2]=[0,rise];return points;
}
export function arcadeGeometry(p:BuildingParameters){
  const c=p.components??defaultBuildingComponents(p.presetId),precise=isCircularArcade(c),bay=(p.widthM-.6)/p.bays,band=precise?(c.archBandM??.2):.2,spring=precise?(c.archSpringM??2.3):2.3,a=bay/2-band;
  const rise=precise?a*(c.archRiseRatio??(c.archProfile==="two-centred"?1.2:.3)):c.archProfile==="lintel"?0:c.archProfile==="pointed"?Math.min(a,p.heightM-spring-.3):Math.min(a,.65);
  let outer:Point2[]=[],inner:Point2[]=[];
  if(precise){inner=circularArchCurve(c.archProfile as "circular-segment"|"two-centred",a,rise);outer=circularArchCurve(c.archProfile as "circular-segment"|"two-centred",a+band,rise+band);}
  else for(let j=0;j<=24;j++){const angle=j/24*Math.PI,shape=c.archProfile==="lintel"?1:c.archProfile==="pointed"?1-Math.abs(Math.cos(angle)):Math.sin(angle);outer.push([(a+band)*Math.cos(angle),(rise+band)*shape]);inner.push([a*Math.cos(angle),rise*shape]);}
  return {bay,band,spring,a,rise,outer,inner,profile:[...outer,...inner.toReversed()],precise};
}

/** Closed shell with shared vertices, outward winding and a sealed springing annulus. */
export function domeShell(radius:number,rise:number,thickness:number,origin:Point3):FacetedSolid {
  const segments=48,rings=12,vertices:Point3[]=[],faces:number[][]=[];
  for(let side=0;side<2;side++) {
    const r=radius-side*thickness,h=rise-side*thickness,start=vertices.length;
    for(let ring=0;ring<rings;ring++) {
      const phi=ring/rings*Math.PI/2;
      for(let j=0;j<segments;j++) vertices.push([origin[0]+r*Math.cos(phi)*Math.cos(j*2*Math.PI/segments),origin[1]+r*Math.cos(phi)*Math.sin(j*2*Math.PI/segments),origin[2]+h*Math.sin(phi)]);
    }
    const apex=vertices.length;vertices.push([origin[0],origin[1],origin[2]+h]);
    const add=(face:number[])=>faces.push(side?face.toReversed():face);
    for(let i=0;i<rings-1;i++) for(let j=0;j<segments;j++) {
      const a=start+i*segments+j,b=start+i*segments+(j+1)%segments,c=b+segments,d=a+segments;
      add([a,b,c]);add([a,c,d]);
    }
    for(let j=0;j<segments;j++) add([start+(rings-1)*segments+j,start+(rings-1)*segments+(j+1)%segments,apex]);
  }
  const inner=rings*segments+1;
  for(let j=0;j<segments;j++) {const next=(j+1)%segments;faces.push([j,inner+j,inner+next],[j,inner+next,next]);}
  return {kind:"faceted",vertices,faces};
}

export function createBuilding(p:BuildingParameters):BuildingModel {
  const errors=buildingErrors(p);if(errors.length) throw new Error(errors.join(" "));
  const {widthM:w,depthM:d,heightM:h,wallM:t,slabM:s,doorWidthM:dw,doorHeightM:dh}=p,elements:BuildingElement[]=[];
  const c=p.components??defaultBuildingComponents(p.presetId);
  const add=(id:string,name:string,ifcClass:BuildingElement["ifcClass"],role:BuildingElement["role"],solids:BuildingSolid[],hostId?:string)=>elements.push({id,name,ifcClass,role,solids,...(hostId?{hostId}:{})});
  add("floor","Hall floor slab","IfcSlab","floor",[box(0,0,-s,w,d,s)]);
  add("wall-qibla","Prayer-focus wall (orientation to be set on site)","IfcWall","wall",[box(0,0,0,w,t,h)]);
  const jamb=(w-dw)/2;
  add("wall-entry","Entrance wall","IfcWall","wall",[box(0,d-t,0,jamb,t,h),box(jamb+dw,d-t,0,jamb,t,h),box(jamb,d-t,dh,dw,t,h-dh)]);
  add("opening-entry","Main doorway clear opening","IfcOpeningElement","opening",[box(jamb,d-t,0,dw,t,dh)],"wall-entry");
  // Side windows are real omissions from the wall solids, with traceable opening hosts.
  const sill=1.2,winH=Math.min(1.6,h-2),span=d-2*t,spacing=span/p.bays,winW=Math.min(1.4,spacing*.6);
  for(const side of ["west","east"] as const) {
    const x=side==="west"?0:w-t,solids:BuildingSolid[]=[];
    solids.push(box(x,t,0,t,span,sill),box(x,t,sill+winH,t,span,h-sill-winH));
    let cursor=t;
    for(let i=0;i<p.bays;i++) {
      const y=t+spacing*(i+.5)-winW/2;
      solids.push(box(x,cursor,sill,t,y-cursor,winH));cursor=y+winW;
      add(`window-${side}-${i}`,`${side} window ${i+1} clear opening`,"IfcOpeningElement","opening",[box(x,y,sill,t,winW,winH)],`wall-${side}`);
    }
    solids.push(box(x,cursor,sill,t,d-t-cursor,winH));
    add(`wall-${side}`,`${side} window wall`,"IfcWall","wall",solids);
  }
  if(p.roof==="dome") {
    const r=Math.min(w,d)*.32;
    add("roof-deck","Roof deck around dome opening","IfcSlab","roof",[extrusion(rect(w,d),s,[0,0,h],"z",[circle(r-s,w/2,d/2).toReversed()])]);
    add("roof-dome","Faceted dome shell","IfcRoof","roof",[domeShell(r,p.domeRiseM,s,[w/2,d/2,h+s])]);
  } else if(p.roof==="pitched") {
    const rise=Math.min(w*.2,4);
    for(const [id,y] of [["qibla",t],["entry",d]] as const) add(`gable-${id}`,`${id} gable infill`,"IfcWall","wall",[extrusion([[0,0],[w,0],[w/2,rise]],t,[0,y,h],"negative-y")]);
    for(const side of [0,1]) {
      const pts:Point2[]=side===0?[[0,0],[w/2,rise],[w/2,rise+s],[0,s]]:[[w/2,rise],[w,0],[w,s],[w/2,rise+s]];
      add(`roof-slope-${side}`,`${side===0?"West":"East"} pitched roof`,"IfcRoof","roof",[extrusion(pts,d,[0,d,h],"negative-y")]);
    }
  } else {
    const holes:Point2[][]=[];
    for(let row=1;row<=c.roofLightRows;row++)for(let col=1;col<=c.roofLightRows;col++){
      const x=w*col/(c.roofLightRows+1),y=d*row/(c.roofLightRows+1);
      holes.push(circle(c.roofLightRadiusM,x,y).toReversed());
      add(`roof-light-${row}-${col}`,`Roof light ${row}.${col} void`,"IfcOpeningElement","opening",[extrusion(circle(c.roofLightRadiusM),s,[x,y,h])],"roof-flat");
    }
    add("roof-flat","Flat roof deck","IfcSlab","roof",[extrusion(rect(w,d),s,[0,0,h],"z",holes)]);
  }
  const columnProfile=c.columnProfile==="square"?rect(c.columnRadiusM*2,c.columnRadiusM*2).map(([x,y])=>[x-c.columnRadiusM,y-c.columnRadiusM] as Point2):c.columnProfile==="octagonal"?Array.from({length:8},(_,i)=>[c.columnRadiusM*Math.cos(i*Math.PI/4),c.columnRadiusM*Math.sin(i*Math.PI/4)] as Point2):circle(c.columnRadiusM);
  for(let row=1;row<=c.columnRows;row++)for(let col=1;col<p.bays;col++)add(`hall-column-${row}-${col}`,`Hall column ${row}.${col} · ${c.columnProfile}`,"IfcColumn","column",[extrusion(columnProfile,h,[w*col/p.bays,d*row/(c.columnRows+1),0])]);
  if(p.arcade) {
    const front=d+c.porticoDepthM-.3,colR=.2,{bay,spring,outer,profile:archProfile}=arcadeGeometry(p);
    add("portico-floor","Covered arrival floor","IfcSlab","floor",[box(0,d,-s,w,c.porticoDepthM,s)]);
    add("portico-roof","Covered arrival roof","IfcSlab","roof",[box(0,d,h,w,c.porticoDepthM,s)]);
    for(let i=0;i<=p.bays;i++) add(`portico-column-${i}`,`Portico column ${i+1}`,"IfcColumn","column",[extrusion(circle(colR),spring,[.3+i*bay,front,0])]);
    for(let i=0;i<p.bays;i++) {
      add(`portico-arch-${i}`,`Portico arch ${i+1}`,"IfcBeam","arch",[extrusion(archProfile,.4,[.3+(i+.5)*bay,front+.2,spring],"negative-y")]);
      // Spandrel carries the arcade to the roof datum without claiming a structural system.
      const top=h-spring,profile:Point2[]=[[-bay/2,top],...outer.toReversed(),[bay/2,top]];
      // Remove duplicate endpoints before export (zero-length IFC edges are invalid).
      const clean=profile.filter((pt,index)=>!index||Math.hypot(pt[0]-profile[index-1][0],pt[1]-profile[index-1][1])>1e-8);
      add(`portico-spandrel-${i}`,`Portico spandrel ${i+1}`,"IfcWall","wall",[extrusion(clean,.3,[.3+(i+.5)*bay,front+.15,spring],"negative-y")]);
    }
  }
  const layout=buildingLayout(p);
  if(layout.hasCourt) add("court","Open courtyard study","IfcSlab","floor",[box(0,layout.courtStartM,-s,w,layout.courtDepthM,s)]);
  if(c.screenPattern!=="none")for(const opening of elements.filter(e=>e.role==="opening"&&e.id.startsWith("window-"))){
    const o=opening.solids[0] as Extrusion,ww=o.profile[2][1],hh=o.depth,cellW=ww/c.screenCells,cellH=hh/c.screenCells,holes:Point2[][]=[];
    for(let row=0;row<c.screenCells;row++)for(let col=0;col<c.screenCells;col++){
      const x=(col+.5)*cellW,y=(row+.5)*cellH,rx=cellW*.32,ry=cellH*.32;
      holes.push((c.screenPattern==="diamond"?[[x-rx,y],[x,y-ry],[x+rx,y],[x,y+ry]]:[[x-rx,y-ry],[x+rx,y-ry],[x+rx,y+ry],[x-rx,y+ry]]).toReversed() as Point2[]);
    }
    // Profile coordinates are Y/Z; positive-X extrusion gives a pierced window infill.
    const depth=.06,x=o.origin[0]+t/2-depth/2;
    add(`screen-${opening.id}`,`${c.screenPattern} screen · ${opening.name}`,"IfcPlate","screen",[{kind:"extrusion",profile:rect(ww,hh),holes,origin:[x,o.origin[1],o.origin[2]],axis:"x",depth}]);
  }
  return {schema:BUILDING_SCHEMA,units:"m",status:"executable",parameters:{...p},elements,grossHallAreaM2:w*d,internalHallAreaM2:(w-2*t)*(d-2*t)};
}

/** Seed an empty room workspace; never silently replace a developed floor plan. */
export function buildingToFloorPlan(p:BuildingParameters,existing:FloorPlanState):FloorPlanState {
  const model=createBuilding(p);
  if(existing.spaces.length||existing.openings.length||existing.annotations.length||existing.levels.length!==1) throw new Error("Your floor plan already contains work. Export this building study and coordinate its dimensions with the existing plan.");
  const levelId=existing.levels[0].id,t=p.wallM,spaces:PlanSpace[]=[];
  const add=(id:string,name:string,kind:PlanSpace["kind"],xM:number,yM:number,widthM:number,depthM:number)=>spaces.push({id,levelId,name,kind,xM,yM,widthM,depthM,clearHeightM:p.heightM,capacityInput:0,accessibleJourney:false,privacy:"transition",adjacentTo:[],separateFrom:[],finishRef:"",notes:"From dimensioned building study. Coordinate program, qibla, accessibility, structure and services."});
  add("building-prayer","Prayer hall","prayer",t,t,p.widthM-2*t,p.depthM-2*t);
  if(p.arcade)add("building-arrival","Covered arrival","circulation",0,p.depthM,p.widthM,buildingLayout(p).arrivalDepthM);
  const layout=buildingLayout(p);
  if(layout.hasCourt)add("building-court","Open courtyard","courtyard",0,layout.courtStartM,p.widthM,layout.courtDepthM);
  const openings=model.elements.filter(e=>e.role==="opening"&&e.hostId?.startsWith("wall-")).map(e=>{
    const solid=e.solids[0] as Extrusion,entry=e.id==="opening-entry",west=e.hostId==="wall-west";
    return {id:e.id,spaceId:"building-prayer",levelId,kind:entry?"door" as const:"window" as const,label:e.name,hostEdge:entry?"south" as const:west?"west" as const:"east" as const,offsetM:entry?p.widthM/2-t:solid.origin[1]+solid.profile[2][1]/2-t,widthM:entry?p.doorWidthM:solid.profile[2][1],heightM:solid.depth,sillM:solid.origin[2],operation:"Unspecified",fireEvidenceRef:"",accessEvidenceRef:"",notes:entry?"Door assembly and operation require design.":"Window sill carried from the building study."};
  });
  return {...existing,footprint:{widthM:p.widthM,depthM:layout.totalDepthM},levels:[{...existing.levels[0],elevationM:0,floorToFloorM:p.heightM+p.slabM,status:"working"}],activeLevelId:levelId,spaces,openings,updatedAt:new Date().toISOString()};
}
