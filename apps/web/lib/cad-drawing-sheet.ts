import {cadClosedBoundaryArea,wallLength,type CadDocument,type CadWall} from "./cad-authoring-core";
import {cadPlanOpenings} from "./cad-plan-projection";
import {cadSpaceRing} from "./cad-architecture-geometry";
import {validateCadProduction} from "./cad-production-integrity";

export type DrawingOptions={view:"plan"|"wall";wallId:string;phase:"all"|CadWall["phase"];units:"m"|"mm";dimensions:boolean;labels:boolean;spaces:boolean;openings:boolean;paper:"A4"|"A3";orientation:"landscape"|"portrait";scale:50|100|200|500;title:string};
export const DEFAULT_DRAWING_OPTIONS:DrawingOptions={view:"plan",wallId:"",phase:"all",units:"m",dimensions:true,labels:true,spaces:true,openings:true,paper:"A3",orientation:"landscape",scale:100,title:"Mosque concept study"};
export type DrawingLine={id:string;x1:number;y1:number;x2:number;y2:number;width:number;kind:"wall"|"opening"|"dimension";phase?:CadWall["phase"]};
export type DrawingRect={id:string;x:number;y:number;width:number;height:number;kind:"wall"|"door"|"window"|"opening";phase?:CadWall["phase"]};
export type DrawingText={x:number;y:number;text:string;kind:"label"|"dimension"};
export type DrawingProjection={lines:DrawingLine[];rects:DrawingRect[];polygons:{id:string;points:{x:number;y:number}[]}[];texts:DrawingText[];bounds:{x:number;y:number;width:number;height:number};warnings:string[];elements:string[]};
export const drawingDimension=(metres:number,units:DrawingOptions["units"])=>units==="mm"?`${Math.round(metres*1000)} mm`:`${metres.toFixed(2)} m`;
const phases=["all","existing","new","temporary","demolish"];
export function validateDrawingOptions(options:DrawingOptions){
  if(!options||!["plan","wall"].includes(options.view)||!phases.includes(options.phase)||!["m","mm"].includes(options.units)||!["A4","A3"].includes(options.paper)||!["landscape","portrait"].includes(options.orientation)||![50,100,200,500].includes(options.scale)||typeof options.title!=="string"||options.title.length>120||typeof options.wallId!=="string"||[options.dimensions,options.labels,options.spaces,options.openings].some(value=>typeof value!=="boolean"))throw new Error("Choose supported drawing settings and a title up to 120 characters.");
}
export function projectCadDrawing(doc:CadDocument,options:DrawingOptions):DrawingProjection {
  validateDrawingOptions(options);
  if(validateCadProduction(doc).some(issue=>issue.level==="blocker"))throw new Error("Resolve blocking model geometry before producing a drawing.");
  const walls=doc.walls.filter(w=>options.phase==="all"||w.phase===options.phase);
  const result:DrawingProjection={lines:[],rects:[],polygons:[],texts:[],bounds:{x:-1,y:-1,width:2,height:2},warnings:[],elements:[]};
  const dim=(x1:number,y1:number,x2:number,y2:number,value:number)=>{result.lines.push({id:"",x1,y1,x2,y2,width:.012,kind:"dimension"});result.texts.push({x:(x1+x2)/2,y:(y1+y2)/2-.12,text:drawingDimension(value,options.units),kind:"dimension"});};
  if(options.view==="wall"){
    const wall=walls.find(w=>w.id===options.wallId);if(!wall){result.warnings.push("Select a wall in the displayed phase to see its elevation.");return result;}
    const length=wallLength(wall);
    result.rects.push({id:wall.id,x:0,y:-wall.heightM,width:length,height:wall.heightM,kind:"wall",phase:wall.phase});result.elements.push(wall.id);
    if(options.labels)result.texts.push({x:length/2,y:-wall.heightM-.4,text:wall.name||wall.id,kind:"label"});
    if(options.openings)for(const opening of doc.openings.filter(o=>o.hostWallId===wall.id)){
      result.rects.push({id:opening.id,x:opening.offsetM,y:-opening.sillM-opening.heightM,width:opening.widthM,height:opening.heightM,kind:opening.kind});result.elements.push(opening.id);
      if(options.labels)result.texts.push({x:opening.offsetM+opening.widthM/2,y:-opening.sillM-opening.heightM/2,text:opening.name||opening.id,kind:"label"});
      if(options.dimensions){result.texts.push({x:opening.offsetM+opening.widthM/2,y:-opening.sillM-opening.heightM/2+.3,text:`${drawingDimension(opening.widthM,options.units)} × ${drawingDimension(opening.heightM,options.units)}`,kind:"dimension"});result.texts.push({x:opening.offsetM+opening.widthM/2,y:-opening.sillM-opening.heightM/2+.6,text:`Bottom ${drawingDimension(opening.sillM,options.units)}`,kind:"dimension"});}
    }
    if(options.dimensions){dim(0,.65,length,.65,length);dim(-.65,0,-.65,-wall.heightM,wall.heightM);result.texts.push({x:length/2,y:1.05,text:`Level elevation ${drawingDimension(doc.level.elevationM,options.units)}`,kind:"dimension"});}
    result.bounds={x:-1.4,y:-wall.heightM-1.1,width:length+2.8,height:wall.heightM+2.6};
    result.warnings.push("Elevation is viewed from the wall start toward its end; it is not a compass façade or a building section.");
  }else{
    if(!walls.length){result.warnings.push("No walls match this phase. Choose another phase or create walls first.");return result;}
    const points=walls.flatMap(w=>[w.start,w.end]),xs=points.map(p=>p.x),ys=points.map(p=>-p.y),padding=1.8;
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    result.bounds={x:minX-padding,y:minY-padding,width:Math.max(1,maxX-minX)+padding*2,height:Math.max(1,maxY-minY)+padding*2};
    for(const wall of walls){result.elements.push(wall.id);result.lines.push({id:wall.id,x1:wall.start.x,y1:-wall.start.y,x2:wall.end.x,y2:-wall.end.y,width:wall.thicknessM,kind:"wall",phase:wall.phase});if(options.labels)result.texts.push({x:(wall.start.x+wall.end.x)/2,y:-(wall.start.y+wall.end.y)/2-.2,text:wall.name||wall.id,kind:"label"});if(options.dimensions){const length=wallLength(wall),dx=(wall.end.x-wall.start.x)/length,dy=-(wall.end.y-wall.start.y)/length;dim(wall.start.x-dy*.5,-wall.start.y+dx*.5,wall.end.x-dy*.5,-wall.end.y+dx*.5,length);}}
    if(options.spaces)for(const space of doc.spaces){if(!space.boundaryWallIds.every(id=>walls.some(w=>w.id===id)))continue;const ring=cadSpaceRing(space,doc);if(ring){result.polygons.push({id:space.id,points:ring.map(p=>({x:p.x,y:-p.y}))});result.elements.push(space.id);}}
    if(options.openings)for(const opening of cadPlanOpenings(doc).filter(o=>walls.some(w=>w.id===o.hostWallId))){result.lines.push({id:opening.id,x1:opening.start.x,y1:-opening.start.y,x2:opening.end.x,y2:-opening.end.y,width:opening.thicknessM+.04,kind:"opening"});result.elements.push(opening.id);}
    if(options.dimensions){dim(minX,maxY+1,maxX,maxY+1,maxX-minX);dim(minX-1,minY,minX-1,maxY,maxY-minY);}
    result.warnings.push("Plan shows wall paths and hosted opening positions at all heights; it is not a cut-plane or verified clear-width drawing.");
  }
  if(options.phase!=="all")result.warnings.push(`Only ${options.phase} walls and their hosted openings are shown; filtered views are not complete building quantities.`);
  if(!options.openings)result.warnings.push("Openings are hidden in this drawing; the model is unchanged.");
  return result;
}
export function drawingSheetLayout(projection:DrawingProjection,options:DrawingOptions){
  validateDrawingOptions(options);
  const short=options.paper==="A4"?210:297,long=options.paper==="A4"?297:420;
  const width=options.orientation==="landscape"?long:short,height=options.orientation==="landscape"?short:long;
  const frame={x:12,y:27,width:width-24,height:height-77},factor=1000/options.scale;
  const drawingWidth=projection.bounds.width*factor,drawingHeight=projection.bounds.height*factor;
  return {width,height,frame,factor,drawingWidth,drawingHeight,fits:drawingWidth<=frame.width&&drawingHeight<=frame.height,offsetX:frame.x+(frame.width-drawingWidth)/2-projection.bounds.x*factor,offsetY:frame.y+(frame.height-drawingHeight)/2-projection.bounds.y*factor};
}
export function recommendedDrawingScale(projection:DrawingProjection,options:DrawingOptions){return ([50,100,200,500] as const).find(scale=>drawingSheetLayout(projection,{...options,scale}).fits)??null;}
export const escapeDrawingXml=(text:string)=>text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
const color=(phase?:CadWall["phase"])=>phase==="demolish"?"#a83f32":phase==="temporary"?"#927022":phase==="existing"?"#68685e":"#164e42";
const n=(value:number)=>Number(value.toFixed(6));
export function exportCadDrawingSvg(doc:CadDocument,options:DrawingOptions,expectedRevision:number){
  if(doc.revision!==expectedRevision)throw new Error("The model revision changed. Review the current drawing before exporting.");
  const projection=projectCadDrawing(doc,options),layout=drawingSheetLayout(projection,options);
  if(!projection.elements.length)throw new Error("There is no geometry in this drawing. Select a wall or a populated phase.");
  if(!layout.fits)throw new Error("This drawing does not fit the selected paper and scale. Choose a larger denominator or sheet.");
  const tx=(x:number)=>n(layout.offsetX+x*layout.factor),ty=(y:number)=>n(layout.offsetY+y*layout.factor),size=(x:number)=>n(x*layout.factor);
  const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}mm" height="${layout.height}mm" viewBox="0 0 ${layout.width} ${layout.height}" role="img" aria-labelledby="drawing-title drawing-desc">`,`<title id="drawing-title">${escapeDrawingXml(options.title||"Mosque concept study")}</title>`,`<desc id="drawing-desc">Conceptual ${options.view==="plan"?"plan":"wall elevation"}, revision ${doc.revision}, 1:${options.scale}. Not for construction. All dimensions require professional verification.</desc>`,`<rect width="100%" height="100%" fill="white"/>`,`<text x="12" y="14" font-family="sans-serif" font-size="5" fill="#164e42">${escapeDrawingXml((options.title||"Mosque concept study").slice(0,45))}</text>`,`<text x="12" y="21" font-family="sans-serif" font-size="3">${options.view==="plan"?"PLAN":"WALL ELEVATION"} · ${escapeDrawingXml(doc.level.name.slice(0,60))} · revision ${doc.revision} · phase ${options.phase}</text>`];
  parts.push(`<defs><clipPath id="drawing-frame"><rect x="${layout.frame.x}" y="${layout.frame.y}" width="${layout.frame.width}" height="${layout.frame.height}"/></clipPath></defs><g clip-path="url(#drawing-frame)">`);
  for(const polygon of projection.polygons)parts.push(`<polygon points="${polygon.points.map(p=>`${tx(p.x)},${ty(p.y)}`).join(" ")}" fill="#ecf3ee" stroke="none"/>`);
  for(const rect of projection.rects)parts.push(`<rect x="${tx(rect.x)}" y="${ty(rect.y)}" width="${size(rect.width)}" height="${size(rect.height)}" fill="${rect.kind==="wall"?"#ece9de":rect.kind==="window"?"#d6edf4":"white"}" stroke="${color(rect.phase)}" stroke-width=".3"/>`);
  for(const line of projection.lines)parts.push(`<line x1="${tx(line.x1)}" y1="${ty(line.y1)}" x2="${tx(line.x2)}" y2="${ty(line.y2)}" stroke="${line.kind==="opening"?"#287c99":line.kind==="dimension"?"#67766f":color(line.phase)}" stroke-width="${line.kind==="dimension"?.18:Math.max(.3,size(line.width))}"${line.phase==="demolish"?' stroke-dasharray="2 1"':""}/>`);
  for(const text of projection.texts)parts.push(`<text x="${tx(text.x)}" y="${ty(text.y)}" text-anchor="middle" font-family="sans-serif" font-size="${text.kind==="dimension"?2.5:2.8}" fill="#183f35">${escapeDrawingXml(text.text.slice(0,60))}</text>`);
  parts.push("</g>");
  const barM=options.scale/50,barWidth=barM*layout.factor,y=layout.height-38;
  parts.push(`<path d="M12 ${y-2}V${y}H${12+barWidth}V${y-2}" fill="none" stroke="#173f35" stroke-width=".4"/>`,`<text x="12" y="${y+5}" font-family="sans-serif" font-size="3">${drawingDimension(barM,options.units)} · 1:${options.scale} at 100% print size; verify the scale bar after printing.</text>`,`<text x="12" y="${layout.height-23}" font-family="sans-serif" font-size="3">CONCEPTUAL — NOT FOR CONSTRUCTION · ${escapeDrawingXml(doc.id.slice(0,32))} · ${doc.units} model units</text>`,`<text x="12" y="${layout.height-16}" font-family="sans-serif" font-size="2.6">Concept dimensions; layers may be hidden. No code, structural or accessibility approval.</text>`,`<text x="12" y="${layout.height-9}" font-family="sans-serif" font-size="2.6">mosque.build · User-authored geometry, not surveyed evidence. Hidden layers/phase filters may omit information.</text>`,`</svg>`);
  return parts.join("\n");
}
export function drawingSpaceLegend(doc:CadDocument,projection:DrawingProjection){return doc.spaces.filter(s=>projection.elements.includes(s.id)).map(s=>({id:s.id,name:s.name,kind:s.kind,areaM2:cadClosedBoundaryArea(s,doc.walls)}));}
