import {cadClosedBoundaryArea, wallLength, type CadDocument, type CadWall, type CadSpace, type Point2} from "./cad-authoring-core";

export type WallPanel = {x: number; y: number; width: number; height: number};
/** Metres in the wall's own start-to-end/elevation frame. No renderer entities. */
export function cadWallPanels(wall: CadWall, doc: CadDocument): WallPanel[] {
  const length = wallLength(wall);
  if (!Number.isFinite(length) || length < .05 || !Number.isFinite(wall.heightM) || wall.heightM <= 0) return [];
  const openings = doc.openings.filter(item => item.hostWallId === wall.id);
  if (openings.some(o => ![o.offsetM,o.widthM,o.heightM,o.sillM].every(Number.isFinite) || o.offsetM < 0 || o.widthM <= 0 || o.heightM <= 0 || o.sillM < 0 || o.offsetM + o.widthM > length || o.sillM + o.heightM > wall.heightM)) throw new Error("Opening geometry must fit its host before a cut-wall view can be built.");
  const xs = [...new Set([0, length, ...openings.flatMap(o => [o.offsetM, o.offsetM + o.widthM])])].sort((a,b)=>a-b);
  const panels: WallPanel[] = [];
  let previous = new Map<string, WallPanel>();
  for (let i=0;i<xs.length-1;i++) {
    const x=xs[i], right=xs[i+1], mid=(x+right)/2;
    const cuts=openings.filter(o=>o.offsetM<mid&&o.offsetM+o.widthM>mid).map(o=>[o.sillM,o.sillM+o.heightM]).sort((a,b)=>a[0]-b[0]);
    const spans: number[][]=[]; let cursor=0;
    for(const [bottom,top] of cuts){if(bottom>cursor)spans.push([cursor,bottom]);cursor=Math.max(cursor,top);}
    if(cursor<wall.heightM)spans.push([cursor,wall.heightM]);
    const next=new Map<string,WallPanel>();
    for(const [bottom,top] of spans){const key=`${bottom}:${top}`, prior=previous.get(key);if(prior&&Math.abs(prior.x+prior.width-x)<1e-8){prior.width=right-prior.x;next.set(key,prior);}else{const panel={x,y:bottom,width:right-x,height:top-bottom};panels.push(panel);next.set(key,panel);}}
    previous=next;
    if(panels.length>10_000)throw new Error("This wall is too complex for the browser cut-wall view. Use the drawing and opening schedule.");
  }
  return panels;
}
export function cadSpaceRing(space: CadSpace, doc: CadDocument): Point2[] | null {
  if (cadClosedBoundaryArea(space,doc.walls) === null) return null;
  const remaining=space.boundaryWallIds.map(id=>doc.walls.find(w=>w.id===id)!);
  const first=remaining.shift()!, ring=[{...first.start},{...first.end}];
  const near=(a:Point2,b:Point2)=>Math.hypot(a.x-b.x,a.y-b.y)<=.001;
  while(remaining.length){const last=ring.at(-1)!;const index=remaining.findIndex(w=>near(w.start,last)||near(w.end,last));if(index<0)return null;const wall=remaining.splice(index,1)[0];ring.push({...(near(wall.start,last)?wall.end:wall.start)});}
  return ring.slice(0,-1);
}
export function cadArchitectureQuantities(doc: CadDocument) {
  return doc.walls.map(wall=>{
    const openings=doc.openings.filter(o=>o.hostWallId===wall.id);
    const grossM2=wallLength(wall)*wall.heightM;
    const netM2=cadWallPanels(wall,doc).reduce((sum,p)=>sum+p.width*p.height,0);
    return {id:wall.id,name:wall.name,phase:wall.phase,lengthM:wallLength(wall),grossM2,voidM2:grossM2-netM2,netM2,volumeM3:netM2*wall.thicknessM,openingCount:openings.length};
  });
}
