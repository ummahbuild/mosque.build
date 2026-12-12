import * as THREE from "three";
import {wallLength,type CadDocument,type CadWall} from "./cad-authoring-core";
import {cadWallPanels} from "./cad-architecture-geometry";

export type CadThreeOptions={phase?:"all"|CadWall["phase"];wireframe?:boolean;showOpenings?:boolean;selectedId?:string};
const phaseColor={existing:0xbab3a5,new:0xd8d2c4,temporary:0xd9b86f,demolish:0xc37667};
export function buildCadThreeGroup(doc:CadDocument,options:CadThreeOptions={}) {
  const group=new THREE.Group(); group.name=`mosque.build CAD revision ${doc.revision}`; group.position.y=doc.level.elevationM;
  for(const wall of doc.walls){
    if(options.phase&&options.phase!=="all"&&wall.phase!==options.phase)continue;
    const length=wallLength(wall),angle=Math.atan2(wall.end.y-wall.start.y,wall.end.x-wall.start.x);
    const positions:number[]=[],normals:number[]=[];
    for(const panel of cadWallPanels(wall,doc)){
      const box=new THREE.BoxGeometry(panel.width,panel.height,wall.thicknessM),expanded=box.toNonIndexed();
      const p=expanded.getAttribute("position"),n=expanded.getAttribute("normal");
      for(let i=0;i<p.count;i++){positions.push(p.getX(i)+panel.x+panel.width/2-length/2,p.getY(i)+panel.y+panel.height/2,p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));}
      expanded.dispose();box.dispose();
    }
    if(!positions.length)continue;
    const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:options.selectedId===wall.id?0xd49d34:phaseColor[wall.phase],roughness:.8,wireframe:!!options.wireframe}));
    mesh.position.set((wall.start.x+wall.end.x)/2,0,(wall.start.y+wall.end.y)/2);mesh.rotation.y=-angle;mesh.name=wall.name;mesh.userData={elementId:wall.id,typeId:wall.typeId,phase:wall.phase,conceptualCutGeometry:true};group.add(mesh);
  }
  if(options.showOpenings!==false)for(const opening of doc.openings){
    const host=doc.walls.find(w=>w.id===opening.hostWallId);if(!host||options.phase&&options.phase!=="all"&&host.phase!==options.phase)continue;
    const length=wallLength(host);if(!Number.isFinite(length)||length<=0)continue;
    const t=(opening.offsetM+opening.widthM/2)/length,angle=Math.atan2(host.end.y-host.start.y,host.end.x-host.start.x);
    const proxy=new THREE.Mesh(new THREE.BoxGeometry(opening.widthM,opening.heightM,opening.kind==="window"?.025:.04),new THREE.MeshStandardMaterial({color:options.selectedId===opening.id?0xd49d34:opening.kind==="door"?0x71513a:opening.kind==="window"?0x82b5c5:0x49a58f,roughness:.55,transparent:true,opacity:opening.kind==="door"?.7:opening.kind==="window"?.35:.12,wireframe:!!options.wireframe,depthWrite:false}));
    proxy.position.set(host.start.x+(host.end.x-host.start.x)*t,opening.sillM+opening.heightM/2,host.start.y+(host.end.y-host.start.y)*t);proxy.rotation.y=-angle;proxy.name=opening.name;proxy.userData={elementId:opening.id,typeId:opening.typeId,hostWallId:host.id,proxyOnly:true,kind:opening.kind,phase:host.phase};group.add(proxy);
  }
  return group;
}
export function disposeCadThreeGroup(group:THREE.Group){group.traverse(item=>{const mesh=item as THREE.Mesh;if(mesh.geometry)mesh.geometry.dispose();for(const material of(Array.isArray(mesh.material)?mesh.material:[mesh.material]))if(material)material.dispose()})}
