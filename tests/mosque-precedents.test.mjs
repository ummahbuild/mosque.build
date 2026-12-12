import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import ts from '../apps/web/node_modules/typescript/lib/typescript.js';
import * as core from '../apps/web/lib/parametric-building.ts';
import {newFloorPlan,safeFloorPlan} from '../apps/web/lib/floor-plan-workspace.ts';
import {exportBuildingIfc} from '../apps/web/lib/building-ifc.ts';
const require=createRequire(new URL('../apps/web/package.json',import.meta.url)),THREE=require('three');
function load(name){const mod={exports:{}};const js=ts.transpileModule(readFileSync(new URL(`../apps/web/lib/${name}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('module','exports','require',js)(mod,mod.exports,id=>id==='three'?THREE:id==='./parametric-building'?core:JSON.parse(readFileSync(new URL(`../apps/web/lib/${id}`,import.meta.url),'utf8')));return mod.exports;}
const {mosquePrecedents,precedentImage,filterMosquePrecedents,applyMosquePrecedent,componentChangeSummary}=load('mosque-precedents');
const {buildingSolidGeometry}=load('building-three-geometry');
const {defaultBuilding,defaultBuildingComponents,safeBuilding,buildingErrors,createBuilding,buildingLayout,buildingToFloorPlan,componentLimits}=core;
const configured=(patch={})=>({...defaultBuilding(),roof:'flat',components:{...defaultBuildingComponents('contemporary-local'),...patch}});
const signedArea=points=>points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p[0]*q[1]-q[0]*p[1];},0)/2;
test('precedents carry primary provenance, original summaries, review gates and exact licensed image identity',()=>{
 assert.equal(mosquePrecedents.length,10);assert.equal(new Set(mosquePrecedents.map(p=>p.id)).size,10);
 for(const p of mosquePrecedents){assert.match(p.id,/^[a-z0-9-]+$/);assert.equal(new URL(p.source.url).protocol,'https:');assert.match(p.source.observedAt,/^\d{4}-\d{2}-\d{2}$/);assert.equal(p.source.confidence,'source_backed');assert.equal(p.source.reviewStatus,'editorial_review_pending');assert.ok(p.source.rights);assert.ok(p.facts&&p.modelScope&&p.designLessons.length&&p.reviewQuestions.length);const image=precedentImage(p.id);if(p.imageLineageId){assert.equal(image.lineageId,p.imageLineageId);for(const key of ['creator','license','licenseUrl','observedAt','sourcePage'])assert.ok(image[key]);}else assert.equal(image,undefined);}
 assert.equal(precedentImage('selimiye'),undefined);assert.equal(precedentImage('sancaklar'),undefined);
});
test('reference search combines accent-insensitive words, country and typology with an honest empty state',()=>{
 assert.equal(filterMosquePrecedents('esrefoglu')[0].id,'esrefoglu');assert.equal(filterMosquePrecedents('  DHAKA brick ')[0].id,'bait-ur-rouf');assert.equal(filterMosquePrecedents('','Tunisia').length,1);assert.equal(filterMosquePrecedents('','Iran','Central dome').length,0);assert.equal(filterMosquePrecedents('not-a-mosque').length,0);
});
test('reference application retains user dimensions and notes without mutating the original',()=>{
 const original={...defaultBuilding(),widthM:36,referenceNotes:'Study accessible arrival'};const snapshot=structuredClone(original);
 for(const p of mosquePrecedents){const result=applyMosquePrecedent(original,p.id);assert.equal(result.widthM,36);assert.equal(result.referenceNotes,original.referenceNotes);assert.equal(result.precedentId,p.id);assert.deepEqual(buildingErrors(result),[]);assert.ok(componentChangeSummary(original,result).every(s=>!s.includes('courtDepthM')));assert.ok(safeBuilding(result));}
 assert.deepEqual(original,snapshot);assert.throws(()=>applyMosquePrecedent(original,'unknown'));
});
test('legacy saved studies remain valid; imported component data is bounded and sanitized',()=>{
 assert.deepEqual(safeBuilding(defaultBuilding()),defaultBuilding());
 for(const bad of [null,[],{},'columns',42])assert.equal(safeBuilding({...defaultBuilding(),components:bad}),null);
 for(const [key,[min,max]] of Object.entries(componentLimits))for(const bad of [NaN,Infinity,'2',min-1,max+1])assert.equal(safeBuilding(configured({[key]:bad})),null,`${key} ${bad}`);
 for(const patch of [{columnRows:1.5},{screenCells:3.5},{roofLightRows:.5},{columnProfile:'triangle'},{archProfile:'unknown'},{screenPattern:'sacred'},{courtDepthM:1}])assert.equal(safeBuilding(configured(patch)),null);
 const clean=safeBuilding({...configured({unknown:'discard'}),extra:'discard',precedentId:'kairouan'});assert.equal(clean.extra,undefined);assert.equal(clean.components.unknown,undefined);assert.equal(clean.precedentId,'kairouan');assert.equal(safeBuilding({...configured(),precedentId:'<script>'}),null);
});
test('columns cannot intersect side walls or obstruct roof apertures',()=>{
 assert.match(buildingErrors({...configured({columnRows:2,columnRadiusM:.5}),widthM:10,wallM:.8,bays:9}).join(' '),/intersects the walls/);
 assert.match(buildingErrors({...configured({columnRows:3,roofLightRows:3}),bays:4}).join(' '),/obstructs a roof-light/);
 assert.match(buildingErrors({...configured({roofLightRows:1}),roof:'dome'}).join(' '),/flat deck only/);
});
test('all ten source directions produce finite positive solids, correct holes and unique IDs',()=>{
 for(const p of mosquePrecedents){const model=createBuilding(applyMosquePrecedent(defaultBuilding(),p.id));assert.equal(new Set(model.elements.map(e=>e.id)).size,model.elements.length);
 for(const e of model.elements)for(const s of e.solids){const geometry=buildingSolidGeometry(s);assert.ok([...geometry.getAttribute('position').array].every(Number.isFinite),e.id);geometry.dispose();if(s.kind==='extrusion'){assert.ok(s.depth>0);assert.ok(signedArea(s.profile)>0,e.id);for(const hole of s.holes)assert.ok(signedArea(hole)<0);assert.ok(signedArea(s.profile)>s.holes.reduce((sum,h)=>sum-signedArea(h),0));}}
 }
});
test('screen mesh is inside its side window and rays pass through square and diamond apertures',()=>{
 for(const screenPattern of ['square','diamond']){const model=createBuilding(configured({screenPattern,screenCells:4}));assert.equal(model.elements.filter(e=>e.role==='screen').length,10);
 const solid=model.elements.find(e=>e.id==='screen-window-west-0').solids[0];assert.equal(solid.axis,'x');assert.equal(solid.holes.length,16);const geometry=buildingSolidGeometry(solid),mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));mesh.updateMatrixWorld();
 const ray=(u,v)=>new THREE.Raycaster(new THREE.Vector3(-1,solid.origin[2]+v,-solid.origin[1]-u),new THREE.Vector3(1,0,0)).intersectObject(mesh);
 const hole=solid.holes[0],u=hole.reduce((s,p)=>s+p[0],0)/hole.length,v=hole.reduce((s,p)=>s+p[1],0)/hole.length;assert.equal(ray(u,v).length,0);assert.ok(ray(.005,.005).length>0);
 geometry.computeBoundingBox();assert.ok(Math.abs(geometry.boundingBox.min.x-solid.origin[0])<1e-5);assert.ok(Math.abs(geometry.boundingBox.max.x-solid.origin[0]-solid.depth)<1e-5);geometry.dispose();mesh.material.dispose();}
});
test('roof-light holes are real, hosted and excluded from room wall-opening handoff',()=>{
 const p=configured({roofLightRows:3,courtDepthM:12,porticoDepthM:5}),model=createBuilding(p),roof=model.elements.find(e=>e.id==='roof-flat').solids[0];assert.equal(roof.holes.length,9);assert.equal(model.elements.filter(e=>e.hostId==='roof-flat').length,9);
 const geometry=buildingSolidGeometry(roof),mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));mesh.updateMatrixWorld();const ray=(x,y)=>new THREE.Raycaster(new THREE.Vector3(x,20,-y),new THREE.Vector3(0,-1,0)).intersectObject(mesh);assert.equal(ray(6,7).length,0);assert.ok(ray(1,1).length>0);geometry.dispose();mesh.material.dispose();
 assert.equal(buildingLayout(p).totalDepthM,45);const floor=buildingToFloorPlan(p,newFloorPlan());assert.ok(safeFloorPlan(floor));assert.equal(floor.spaces.find(s=>s.kind==='courtyard').depthM,12);assert.equal(floor.openings.length,11);assert.ok(floor.openings.every(o=>!o.id.startsWith('roof-light')));
});
test('straight lintels connect to the arrival column top without an unsupported gap',()=>{
 const model=createBuilding(configured({archProfile:'lintel'}));const arch=model.elements.find(e=>e.id==='portico-arch-0').solids[0],column=model.elements.find(e=>e.id==='portico-column-0').solids[0];assert.equal(Math.min(...arch.profile.map(p=>p[1]))+arch.origin[2],column.depth);assert.ok(signedArea(arch.profile)>0);
});
test('IFC4 includes plates, pierced profiles, hosted roof openings and reference provenance',()=>{
 const p={...applyMosquePrecedent(defaultBuilding(),'bait-ur-rouf')},model=createBuilding(p),ifc=exportBuildingIfc(model);assert.equal((ifc.match(/IFCPLATE\(/g)||[]).length,10);assert.ok(ifc.includes('IFCARBITRARYPROFILEDEFWITHVOIDS'));assert.ok(ifc.includes('bait-ur-rouf'));assert.equal((ifc.match(/IFCRELVOIDSELEMENT\(/g)||[]).length,20);assert.ok(!ifc.includes('NaN'));
});
test('independent IFC parser validates every reference recipe and screen profile',{skip:!process.env.IFC_VALIDATION_PYTHON},()=>{
 const dir=mkdtempSync(join(tmpdir(),'mosque-precedents-ifc-'));for(const p of mosquePrecedents)writeFileSync(join(dir,`${p.id}.ifc`),exportBuildingIfc(createBuilding(applyMosquePrecedent(defaultBuilding(),p.id))));const run=spawnSync(process.env.IFC_VALIDATION_PYTHON,['scripts/validate-building-ifc.py',dir],{encoding:'utf8',timeout:120000});assert.equal(run.status,0,run.stdout+run.stderr);
});
