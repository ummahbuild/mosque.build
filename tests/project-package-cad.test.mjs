import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from '../apps/web/node_modules/typescript/lib/typescript.js';
const cache=new Map();
function load(name){if(cache.has(name))return cache.get(name);const mod={exports:{}};cache.set(name,mod.exports);const js=ts.transpileModule(readFileSync(new URL(`../apps/web/lib/${name}.ts`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('module','exports','require',js)(mod,mod.exports,id=>load(id.replace('./','')));return mod.exports;}
const envelope=load('project-package'),review=load('project-package-review'),core=load('cad-authoring-core'),recovery=load('cad-local-recovery');
const fresh=()=>({...core.createCadAuthoringState(),document:core.starterCadDocument(),past:[core.emptyCadDocument()],future:[{...core.starterCadDocument(),revision:3}]});
const pack=cad=>({schema:envelope.PROJECT_PACKAGE_SCHEMA,product:'mosque.build',privacy:'full-local-backup',exportedAt:'2026-12-03T12:00:00.000Z',sections:{patterns:['existing-pattern'],cadAuthoring:cad}});
function storage(){const values=new Map([[core.CAD_AUTHORING_KEY,JSON.stringify(fresh())],['mosque-build.pattern-shortlist.v1','["original"]'],['unrelated','preserve']]);let reads=0,writes=0;return {values,get reads(){return reads},get writes(){return writes},getItem:k=>{reads++;return values.get(k)??null},setItem:(k,v)=>{writes++;values.set(k,v)},removeItem:k=>{writes++;values.delete(k)}};}
const cases=[
 ['null section',()=>null],['empty object',()=>({})],
 ['pending revision',s=>({...s,transaction:{command:{summary:'Pending'}}})],
 ['missing transaction',s=>{delete s.transaction;return s}],
 ['invalid undo geometry',s=>{s.past=[{bad:true}];return s}],
 ['invalid redo geometry',s=>{s.future[0].openings[0].widthM=50;return s}],
 ['missing undo history',s=>{delete s.past;return s}],
 ['missing redo history',s=>{delete s.future;return s}],
 ['unknown schema',s=>({...s,schema:'future@2'})],
 ['unknown status',s=>({...s,status:'approved'})],
 ['stale room area',s=>{s.document.spaces[0].areaM2=999;return s}],
 ['opening above host',s=>{s.document.openings[0].heightM=5;return s}],
 ['overlapping openings',s=>{s.document.openings.push({...s.document.openings[0],id:'door-2'});return s}],
 ['standalone model without history',s=>JSON.parse(core.exportCadJson(s))],
 ['legacy layout needing repair',()=>JSON.parse(readFileSync(new URL('fixtures/cad/legacy-five-wall.json',import.meta.url),'utf8'))],
];
for(const [label,change] of cases)test(`${label} cannot replace any project section`,()=>{
 const data=pack(change(fresh())),store=storage(),before=[...store.values];
 assert.equal(envelope.validateProjectPackage(data).ok,true,'Envelope-only validation reproduced the bypass');
 const checked=review.validateProjectPackage(data);assert.equal(checked.ok,false);assert.match(checked.errors.join(' '),/CAD/);
 assert.throws(()=>review.serializeProjectPackage(data),/CAD/);
 assert.throws(()=>review.restoreProjectPackageSafely(data,store),/CAD/);
 assert.deepEqual([...store.values],before);assert.equal(store.reads,0);assert.equal(store.writes,0);
});
test('complete model and history round-trip without migration or lost revisions',()=>{
 const state=fresh(),data=pack(state),before=structuredClone(data),store=storage();
 const checked=review.validateProjectPackage(JSON.parse(review.serializeProjectPackage(data)));
 assert.equal(checked.ok,true);assert.deepEqual(data,before);assert.deepEqual(checked.data.sections.cadAuthoring,state);
 const snapshot=envelope.snapshotProjectSections(store.getItem,checked.data);
 assert.equal(review.restoreProjectPackageSafely(checked.data,store,snapshot),2);
 const loaded=recovery.readCadRecord(store.values.get(core.CAD_AUTHORING_KEY));assert.equal(loaded.kind,'ready');assert.deepEqual(loaded.state,state);
 assert.deepEqual(core.undoCadCommand(loaded.state).document,state.past[0]);assert.deepEqual(core.redoCadCommand(loaded.state).document,state.future[0]);assert.equal(store.values.get('unrelated'),'preserve');
});
test('stacked openings from the previous fix remain valid in whole-project backups',()=>{
 const state=fresh();state.document.openings.push({...state.document.openings[0],id:'high-window',kind:'window',sillM:2.5,heightM:.8});
 assert.equal(review.validateProjectPackage(pack(state)).ok,true);
});
test('corruption after preview is rejected at commit before any storage access',()=>{
 const data=pack(fresh()),store=storage(),snapshot=envelope.snapshotProjectSections(store.getItem,data);assert.equal(review.validateProjectPackage(data).ok,true);
 data.sections.cadAuthoring.past=[{bad:true}];const before=[...store.values],reads=store.reads;
 assert.throws(()=>review.restoreProjectPackageSafely(data,store,snapshot),/CAD/);assert.deepEqual([...store.values],before);assert.equal(store.reads,reads);assert.equal(store.writes,0);
});
test('newer saved CAD prevents stale replacement of the whole package',()=>{
 const data=pack(fresh()),store=storage(),snapshot=envelope.snapshotProjectSections(store.getItem,data);
 store.values.set(core.CAD_AUTHORING_KEY,'newer exact record');const before=[...store.values];
 assert.throws(()=>review.restoreProjectPackageSafely(data,store,snapshot),/changed after this preview/);assert.deepEqual([...store.values],before);assert.equal(store.writes,0);
});
test('storage failure rolls back earlier sections and preserves existing CAD',()=>{
 const data=pack(fresh()),store=storage(),before=[...store.values];
 assert.throws(()=>review.restoreProjectPackageSafely(data,{...store,setItem:(k,v)=>{if(k===core.CAD_AUTHORING_KEY)throw Error('quota');store.setItem(k,v)}}),/previous project sections were kept/);
 assert.deepEqual([...store.values],before);
});
test('packages without CAD leave an existing model untouched',()=>{
 const data={...pack(null),sections:{patterns:['new']}},store=storage(),before=store.values.get(core.CAD_AUTHORING_KEY);
 assert.equal(review.restoreProjectPackageSafely(data,store),1);assert.equal(store.values.get(core.CAD_AUTHORING_KEY),before);
});
test('invalid CAD can still be downloaded as exact original recovery text',()=>{
 const raw='  {"schema":"future","document":{}}\n',store=storage();store.values.set(core.CAD_AUTHORING_KEY,raw);
 const archive=envelope.createOriginalRecordsArchive(envelope.snapshotProjectSections(store.getItem));assert.equal(archive.records[core.CAD_AUTHORING_KEY],raw);
 const data=envelope.createProjectPackage(store.getItem,'full-local-backup');assert.throws(()=>review.serializeProjectPackage(data),/CAD/);assert.equal(store.values.get(core.CAD_AUTHORING_KEY),raw);
});
test('brief and action-plan validation also protects commit and export paths',()=>{
 for(const sections of [{brief:{name:'Study',unknownField:true}},{projectActionPlan:{schema:'future'}}]){
  const data={...pack(null),sections},store=storage();assert.equal(review.validateProjectPackage(data).ok,false);assert.throws(()=>review.restoreProjectPackageSafely(data,store));assert.throws(()=>review.serializeProjectPackage(data));assert.equal(store.writes,0);
 }
});
test('UI and handoff exports use the shared section-review boundary',()=>{
 const ui=readFileSync(new URL('../apps/web/components/project-data-manager.tsx',import.meta.url),'utf8'),handoff=readFileSync(new URL('../apps/web/lib/project-handoff.ts',import.meta.url),'utf8');
 assert.match(ui,/import \{restoreProjectPackageSafely,serializeProjectPackage,validateProjectPackage\} from "@\/lib\/project-package-review"/);
 assert.match(handoff,/import \{serializeProjectPackage\} from "\.\/project-package-review"/);
});
