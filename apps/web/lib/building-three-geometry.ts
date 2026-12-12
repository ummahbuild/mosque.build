import {BufferGeometry,ExtrudeGeometry,Float32BufferAttribute,Path,Shape,Vector2} from "three";
import type {BuildingSolid} from "./parametric-building";
/** Render adapter only: canonical metre-based Z-up geometry becomes Three.js Y-up. */
export function buildingSolidGeometry(solid:BuildingSolid):BufferGeometry {
  let geometry:BufferGeometry;
  if(solid.kind==="extrusion") {
    const shape=new Shape(solid.profile.map(pt=>new Vector2(...pt)));
    for(const hole of solid.holes)shape.holes.push(new Path(hole.map(pt=>new Vector2(...pt))));
    geometry=new ExtrudeGeometry(shape,{depth:solid.depth,bevelEnabled:false,steps:1});
    if(solid.axis==="negative-y")geometry.rotateX(Math.PI/2);
    if(solid.axis==="x"){geometry.rotateZ(Math.PI/2);geometry.rotateY(Math.PI/2);}
    geometry.translate(...solid.origin);geometry.rotateX(-Math.PI/2);
  }else{
    geometry=new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(solid.faces.flatMap(face=>face.flatMap(i=>solid.vertices[i])),3));
    geometry.rotateX(-Math.PI/2);geometry.computeVertexNormals();
  }
  return geometry;
}
