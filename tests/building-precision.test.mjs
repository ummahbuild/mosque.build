import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import ts from '../apps/web/node_modules/typescript/lib/typescript.js';
import * as core from '../apps/web/lib/parametric-building.ts';
import {solidVolume,solidPoints,buildingMeasurements,buildingMeasurementsCsv} from '../apps/web/lib/building-measurements.ts';
import {exportBuildingIfc} from '../apps/web/lib/building-ifc.ts';
const {defaultBuilding,defaultBuildingComponents,circularArchCurve,arcadeGeometry,createBuilding,buildingErrors,safeBuilding}=core;
const params=(profile='two-centred',patch={})=>({...defaultBuilding(),components:{...defaultBuildingComponents('ottoman-central'),archProfile:profile,...patch}});
const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
const require=createRequire(new URL('../apps/web/package.json',import.meta.url)),THREE=require('three');
const mod={exports:{}};new Function('module','exports','require',ts.transpileModule(readFileSync(new URL('../apps/web/lib/building-three-geometry.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports,()=>THREE);
const {buildingSolidGeometry}=mod.exports;
test('circular construction points lie on circles, have exact endpoints/crowns and bounded chord error',()=>{
 for(const profile of ['circular-segment','two-centred'])for(const a of [.2,2,12])for(const ratio of profile==='circular-segment'?[.15,.3,1]:[1.05,1.2,2]){
  const rise=a*ratio,curve=circularArchCurve(profile,a,rise),r=profile==='circular-segment'?(a*a+rise*rise)/(2*rise):(a*a+rise*rise)/(2*a);
  assert.deepEqual(curve[0],[a,0]);assert.deepEqual(curve.at(-1),[-a,0]);assert.deepEqual(curve[(curve.length-1)/2],[0,rise]);
  for(let i=0;i<curve.length;i++){
   const [x,y]=curve[i],cx=profile==='two-centred'?(x>=0?-(r-a):r-a):0,cy=profile==='circular-segment'?rise-r:0;
   close(Math.hypot(x-cx,y-cy),r,1e-7);if(i){const before=curve[i-1],chord=Math.hypot(x-before[0],y-before[1]);assert.ok(r-Math.sqrt(Math.max(0,r*r-chord*chord/4))<=.00200001);}
  }
 }
});
test('invalid circular proportions are rejected before geometry construction',()=>{
 for(const [profile,a,rise] of [['circular-segment',2,3],['two-centred',2,1],['two-centred',2,2],['circular-segment',0,1],['circular-segment',NaN,1],['two-centred',2,Infinity]])assert.throws(()=>circularArchCurve(profile,a,rise));
});
test('new settings are bounded, retained in save/export and do not change legacy defaults',()=>{
 const original=defaultBuilding();assert.deepEqual(safeBuilding(original),original);
 const updated=params('two-centred',{archRiseRatio:1.2,archSpringM:2.2,archBandM:.18});assert.deepEqual(safeBuilding(updated),updated);
 for(const patch of [{archRiseRatio:0},{archRiseRatio:3},{archRiseRatio:1},{archSpringM:NaN},{archSpringM:1},{archBandM:.01},{archBandM:.5},{archBandM:'0.2'}])assert.equal(safeBuilding(params('two-centred',patch)),null);
 assert.match(buildingErrors(params('circular-segment',{archRiseRatio:1.5})).join(' '),/1 or less/);
 assert.match(buildingErrors({...params('two-centred'),widthM:60,bays:3}).join(' '),/does not fit below the roof/);
 assert.equal(safeBuilding({...updated,components:{...updated.components,extra:'ignored'}}).components.extra,undefined);
});
test('profile selection keeps legacy ellipse/angular/lintel unchanged and new arcs visibly curved',()=>{
 const old=arcadeGeometry(params('segmental'));assert.equal(old.outer.length,25);close(old.rise,.65);close(old.spring,2.3);
 const pointed=arcadeGeometry(params('pointed')),precise=arcadeGeometry(params('two-centred'));assert.ok(precise.inner.some(([x,y])=>Math.abs(x)>0.1&&y>precise.rise*(1-Math.abs(x)/precise.a)+.1));
 assert.equal(pointed.precise,false);assert.equal(precise.precise,true);
});
test('arch, spandrel and columns agree on springing and remain under roof at valid dimension extremes',()=>{
 for(const profile of ['circular-segment','two-centred'])for(const [widthM,bays,heightM] of [[10,9,3.2],[24,5,6],[60,9,12]]){
  const p={...params(profile,{archSpringM:2,archRiseRatio:profile==='two-centred'?1.1:.3}),widthM,bays,heightM},m=createBuilding(p),arch=m.elements.find(e=>e.id==='portico-arch-0').solids[0],column=m.elements.find(e=>e.id==='portico-column-0').solids[0];
  close(arch.origin[2],column.depth);assert.ok(Math.max(...solidPoints(arch).map(p=>p[2]))<=heightM-.05+1e-8);
  const geometry=buildingSolidGeometry(arch);assert.ok([...geometry.attributes.position.array].every(Number.isFinite));assert.ok(solidVolume(arch)>0);geometry.dispose();
 }
});
test('volume calculation deducts holes, handles all extrusion axes and is translation independent',()=>{
 const s={kind:'extrusion',profile:[[0,0],[4,0],[4,3],[0,3]],holes:[[[1,1],[1,2],[2,2],[2,1]]],origin:[100,200,300],depth:2,axis:'z'};
 for(const axis of ['z','x','negative-y'])close(solidVolume({...s,axis}),22);
 const model=createBuilding(defaultBuilding()),dome=model.elements.find(e=>e.id==='roof-dome').solids[0],moved={...dome,vertices:dome.vertices.map(v=>v.map(x=>x+10000))};close(solidVolume(dome),solidVolume(moved),1e-6);assert.ok(solidVolume(dome)>0);
});
test('screen openings are deducted from volume and report geometric porosity',()=>{
 for(const [screenPattern,expected] of [['square',40.96],['diamond',20.48]]){const model=createBuilding({...params(),components:{...params().components,screenPattern}}),row=buildingMeasurements(model).find(r=>r.role==='screen');close(row.screenOpenPercent,expected);close(row.volumeM3,(row.screenFaceM2-row.screenOpenM2)*.06);close(row.widthM,.06);}
});
test('measurement envelope matches the actual rendered solid bounds for every role and axis',()=>{
 const p=params('circular-segment',{screenPattern:'diamond',courtDepthM:10,columnRows:2}),model=createBuilding(p),measurements=buildingMeasurements(model);
 for(const e of model.elements){const group=new THREE.Group();for(const s of e.solids)group.add(new THREE.Mesh(buildingSolidGeometry(s)));group.updateMatrixWorld(true);const size=new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3()),r=measurements.find(x=>x.id===e.id);close(r.widthM,size.x,1e-4);close(r.depthM,size.z,1e-4);close(r.heightM,size.y,1e-4);group.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});}
});
test('CSV exposes exclusions and voids, preserves units and neutralizes formula-like names',()=>{
 const m=createBuilding(params());m.elements[0].name=' =HYPERLINK("bad")';const csv=buildingMeasurementsCsv(m);assert.ok(csv.includes('No cross-element overlap union'));assert.ok(csv.includes('Opening rows are void volumes'));assert.ok(csv.includes('"\' =HYPERLINK(""bad"")"'));assert.ok(csv.includes('Solid / void volume m3'));assert.equal(buildingMeasurements(m).length,m.elements.length);
});
test('new circular arch IFC exports independently parse and tessellate',{skip:!process.env.IFC_VALIDATION_PYTHON},()=>{
 const dir=mkdtempSync(join(tmpdir(),'mosque-precision-ifc-'));for(const profile of ['circular-segment','two-centred'])writeFileSync(join(dir,`${profile}.ifc`),exportBuildingIfc(createBuilding(params(profile))));const run=spawnSync(process.env.IFC_VALIDATION_PYTHON,['scripts/validate-building-ifc.py',dir],{encoding:'utf8',timeout:120000});assert.equal(run.status,0,run.stdout+run.stderr);
});

test('measurement panel renders disabled arcades safely and exposes readable dimensions and table semantics',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
 const panel={exports:{}};
 const source=ts.transpileModule(readFileSync(new URL('../apps/web/components/building-precision-panel.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 new Function('module','exports','require',source)(panel,panel.exports,id=>id==='@/lib/parametric-building'?core:id==='@/lib/building-measurements'?{buildingMeasurements,buildingMeasurementsCsv}:require(id));
 const render=p=>renderToStaticMarkup(React.createElement(panel.exports.BuildingPrecisionPanel,{model:createBuilding(p),selected:'floor',onSelect:()=>{}}));
 // An inactive arcade may retain proportions that would not fit the roof.
 const disabled={...params('two-centred',{archBandM:.4}),arcade:false,widthM:60,bays:3,heightM:3.2};
 assert.equal(buildingErrors(disabled).length,0);
 assert.match(render(disabled),/Enable the covered arrival arcade/);
 const active=render(params());
 for(const text of ['Bay spacing','Clear arch span','Springing height','Arch rise','4.280 m','scope="col"','scope="row"','Scrollable component measurement schedule','aria-pressed="true"'])assert.ok(active.includes(text),text);
 assert.ok(!active.includes('NaN'));
});
