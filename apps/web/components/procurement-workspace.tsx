"use client";

import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import items from "@/data/procurement-items.json";
import needs from "@/data/procurement-needs.json";
import {QuoteComparison} from "@/components/quote-comparison";
import {
  applyProcurementHandoff,canExportProcurement,dismissProcurementHandoff,emptyProcurementDraft,
  marketplaceLinks,marketplaceRegions,parseProcurementHandoff,procurementBrief,PROCUREMENT_HANDOFF_KEY,
  readProcurementDraft,saveProcurementDraft,type ProcurementDraft,type ProcurementHandoff,type MarketplaceRegion,
} from "@/lib/procurement-draft";
import "./procurement-workspace.css";

const knownIds=items.map(item=>item.id),categories=["All",...new Set(needs.map(item=>item.category))];
function downloadJson(name:string,value:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"})),link=document.createElement("a");
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const storageError=(error:unknown,fallback:string)=>error instanceof Error && /^(The saved sourcing|Another tab|The incoming)/.test(error.message)?error.message:fallback;
export function ProcurementWorkspace(){
  const [query,setQuery]=useState(""),[category,setCategory]=useState("All");
  const [draft,setDraft]=useState(emptyProcurementDraft),[loaded,setLoaded]=useState(false);
  const [message,setMessage]=useState(""),[loadError,setLoadError]=useState(""),[saveError,setSaveError]=useState("");
  const [incoming,setIncoming]=useState<{raw:string;brief:ProcurementHandoff}|null>(null),[incomingError,setIncomingError]=useState("");
  const savedRaw=useRef<string|null|undefined>(undefined);
  const {compare,pack,region,marketRegion,quantity,notes}=draft;
  function load(){
    try {const saved=readProcurementDraft(localStorage,knownIds);savedRaw.current=saved.raw;setDraft(saved.draft);setLoaded(true);setLoadError("")}
    catch(error){setLoadError(storageError(error,"This browser could not access your sourcing plan. Allow site storage and try again. Your saved records have not changed."));return}
    try {const raw=localStorage.getItem(PROCUREMENT_HANDOFF_KEY),brief=parseProcurementHandoff(raw,categories);setIncoming(raw&&brief?{raw,brief}:null);setIncomingError("")}
    catch(error){setIncomingError(storageError(error,"The incoming brief could not be accessed. Your current sourcing plan is still available."))}
  }
  useEffect(()=>{load()},[]);
  useEffect(()=>{
    if(!saveError)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=""};
    window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);
  },[saveError]);
  function persist(patch:Partial<ProcurementDraft>){
    const next={...draft,...patch};setDraft(next);setMessage("");
    try {savedRaw.current=saveProcurementDraft(localStorage,next,savedRaw.current);setSaveError("");dispatchEvent(new Event("mosque-build:project-change"));return true}
    catch(error){setSaveError(storageError(error,"This browser could not save your changes. Allow site storage or free some space, then retry. Keep this page open or export the changes shown here."));return false}
  }
  function useIncoming(){
    if(!incoming)return;
    try {
      const result=applyProcurementHandoff(localStorage,draft,savedRaw.current,incoming.raw,incoming.brief);
      savedRaw.current=result.raw;setDraft(result.draft);setSaveError("");setQuery(incoming.brief.query);setCategory(incoming.brief.category);setIncoming(null);
      setIncomingError(result.cleared?"":"The brief is saved, but its incoming copy could not be cleared. It may be offered again after reload; your saved plan is safe.");
      setMessage("Incoming quantities and requirements saved. Your delivery geography and selected supplier records were kept. Verify every edition, measurement and marketplace result.");
      dispatchEvent(new Event("mosque-build:project-change"));
    } catch(error){setIncomingError(storageError(error,"The incoming brief could not be saved. Your current plan and the incoming copy have been kept. Allow site storage or free some space, then try again."))}
  }
  function keepCurrent(){
    if(!incoming)return;
    try {dismissProcurementHandoff(localStorage,incoming.raw);setIncoming(null);setIncomingError("");setMessage("Kept your current sourcing brief.")}
    catch(error){setIncomingError(storageError(error,"The incoming copy could not be dismissed. Your current sourcing plan has not changed."))}
  }
  const visibleNeeds=useMemo(()=>needs.filter(item=>(category==="All"||item.category===category)&&`${item.name} ${item.category} ${item.brief} ${item.search}`.toLowerCase().includes(query.toLowerCase().trim())),[query,category]);
  const visibleItems=useMemo(()=>items.filter(item=>`${item.name} ${item.vendor} ${item.category} ${item.use}`.toLowerCase().includes(query.toLowerCase().trim())),[query]);
  const compared=compare.map(id=>items.find(item=>item.id===id)).filter(Boolean) as typeof items;
  const toggleCompare=(id:string)=>{if(compare.length>=3&&!compare.includes(id)){setMessage("Compare up to three observed records at a time. Remove one from the comparison below to add another.");return}persist({compare:compare.includes(id)?compare.filter(item=>item!==id):[...compare,id]})};
  const togglePack=(id:string)=>persist({pack:pack.includes(id)?pack.filter(item=>item!==id):[...pack,id]});
  function exportBrief(){
    try {
      downloadJson("mosque-build-procurement-brief.json",procurementBrief(draft,items));
      setMessage("Scope brief download requested. It includes the quantities and requirements shown here, even without supplier records.");
    } catch {setMessage("The brief could not be exported. Add a quantity, requirement or supplier record, then try again.")}
  }
  function exportRecovery(){
    try {downloadJson("mosque-build-sourcing-recovery.json",draft);setMessage("Recovery download requested. It includes the current draft, comparison selections and marketplace region. Keep it before leaving this page.")}
    catch {setMessage("The recovery download could not start. Keep this page open and retry saving or downloading.")}
  }
  if(loadError)return <section className="procurementWorkspace procurementRecovery">
<h2>Your sourcing plan needs attention</h2>
<p role="alert">{loadError}</p>
<div>
<button type="button" onClick={load}>Try loading again</button>
<Link className="button" href="/my-project#project-data-title">Recover saved records in My project</Link>
</div>
</section>;
  if(!loaded)return <section className="procurementWorkspace" role="status">Loading your sourcing plan…</section>;
  return <section className="procurementWorkspace" aria-labelledby="procurement-title">
    <div className="sectionHeading">
<div>
<div className="eyebrow dark">DISCOVER + VERIFY + COMPARE</div>
<h2 id="procurement-title">Build a procurement brief before contacting suppliers.</h2>
<p>Start from common mosque needs, compare observed supplier records where available, and verify suitability, documentation, landed cost and availability directly.</p>
</div>
<div className="procurementCounts">
<b>{compare.length}/3</b>
<span>compared</span>
<b>{pack.length}</b>
<span>in scope brief</span>
</div>
</div>
    {saveError&&<aside className="procurementRecovery" role="alert">
<h3>Changes are not saved on this device</h3>
<p>{saveError}</p>
<div>
<button type="button" onClick={()=>{if(persist({}))setMessage("Sourcing plan saved on this device.")}}>Retry saving</button>
<button type="button" onClick={exportRecovery}>Export unsaved plan</button>
</div>
</aside>}
    {incoming&&<section className="procurementIncoming" aria-labelledby="incoming-brief-title">
<h3 id="incoming-brief-title">Review an incoming sourcing brief</h3>
<p>Use these quantities and requirements from your library or design planner. This replaces those two fields in your current brief; delivery geography and selected supplier records stay in place.</p>
<dl>
<div>
<dt>Current quantity or scope</dt>
<dd>{quantity||"Not specified"}</dd>
</div>
<div>
<dt>Incoming quantity or scope</dt>
<dd>{incoming.brief.quantity||"Not specified"}</dd>
</div>
</dl>
<details>
<summary>Review incoming requirements</summary>
<p>{incoming.brief.notes||"No additional requirements supplied."}</p>
</details>
<div className="incomingActions">
<button type="button" onClick={useIncoming}>Use incoming brief</button>
<button type="button" onClick={keepCurrent}>Keep current brief</button>{canExportProcurement(draft)&&<button type="button" onClick={exportBrief}>Export current brief first</button>}</div>
</section>}
    {incomingError&&<p className="procurementRecovery" role="alert">{incomingError}</p>}
    <div className="procurementTools">
<label>
<span>Search needs and records</span>
<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Try wudu, accessibility, safety or carpet"/>
</label>
<label>
<span>Need category</span>
<select value={category} onChange={event=>setCategory(event.target.value)}>{categories.map(item=>
<option key={item}>{item}</option>)}</select>
</label>
</div>
    <section className="needsCatalog" aria-labelledby="needs-heading">
<header>
<div>
<small>NEEDS CATALOG</small>
<h3 id="needs-heading">Define the requirement, then search marketplaces.</h3>
<p>Lookup buttons open live platform searches. Results are unverified and may include unsuitable, unavailable or misleading listings.</p>
</div>
<label>Marketplace region<select value={marketRegion} onChange={event=>{persist({marketRegion:event.target.value as MarketplaceRegion})}}>{Object.entries(marketplaceRegions).map(([id,value])=>
<option key={id} value={id}>{value.label}</option>)}</select>
</label>
</header>
      {visibleNeeds.length?<div className="needGrid">{visibleNeeds.map(need=>
<article key={need.id}>
<div className="needIcon" aria-hidden="true">
<svg viewBox="0 0 48 48">
<path d="M10 17h28l-2 23H12L10 17Z"/>
<path d="M17 19v-5a7 7 0 0 1 14 0v5"/>
</svg>
</div>
<small>{need.category}</small>
<h4>{need.name}</h4>
<p>{need.brief}</p>
<details>
<summary>Brief checks</summary>
<ul>{need.checks.map(check=>
<li key={check}>{check}</li>)}</ul>
</details>
<div className="marketLinks" aria-label={`Search marketplaces for ${need.name}`}>{marketplaceLinks(need.search,marketRegion).map(platform=>
<a key={platform.id} data-platform={platform.id} href={platform.href} target="_blank" rel="noopener noreferrer" aria-label={`Search ${platform.label} for ${need.name}`}>
<span aria-hidden="true">{platform.mark}</span>{platform.label}</a>)}</div>
</article>)}</div>:<div className="workspaceEmpty">
<h3>No needs match this search.</h3>
<p>Clear the filters or try a broader project requirement.</p>
<button type="button" onClick={()=>{setQuery("");setCategory("All")}}>Show every need</button>
</div>}
    </section>
    <section className="observedProducts" aria-labelledby="observed-heading">
<div className="sectionHeading">
<div>
<small>SOURCED RECORDS</small>
<h3 id="observed-heading">Compare evidence, not marketplace ranking.</h3>
<p>{visibleItems.length} of {items.length} repository records shown. These are observations, not recommendations, availability claims, technical approvals or current quotes.</p>
</div>
</div>{!visibleItems.length&&<div className="workspaceEmpty">
<h4>No sourced records match this search.</h4>
<p>You can still export your requirements without selecting a supplier.</p>
<button type="button" onClick={()=>setQuery("")}>Show all sourced records</button>
</div>}<div className="procurementGrid">{visibleItems.map(item=>
<article key={item.id}>
<div>
<small>{item.category} · {item.status.replace("_"," ")}</small>
<h3>{item.name}</h3>
<p>{item.vendor}</p>
</div>
<p>{item.use}</p>
<ul>{item.technical.map(point=>
<li key={point}>{point}</li>)}</ul>
<dl>
<div>
<dt>Observed</dt>
<dd>{item.observedAt}</dd>
</div>
<div>
<dt>Price evidence</dt>
<dd>{item.price?`${item.price.currency} ${item.price.amount} · ${item.price.scope}`:"No sourced price"}</dd>
</div>
</dl>
<a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">Open observed source ↗</a>
<div className="procurementActions">
<button type="button" aria-pressed={compare.includes(item.id)} onClick={()=>toggleCompare(item.id)}>{compare.includes(item.id)?"Comparing ✓":"Compare"}</button>
<button type="button" aria-pressed={pack.includes(item.id)} onClick={()=>togglePack(item.id)}>{pack.includes(item.id)?"In brief ✓":"Add to brief"}</button>
</div>
</article>)}</div>
</section>
    <p role="status" aria-live="polite">{message}</p>
    {compared.length?<section className="procurementCompareTray">
<div className="sectionHeading">
<div>
<small>COMPARISON</small>
<h3>Compare recorded evidence.</h3>
</div>
<button type="button" onClick={()=>persist({compare:[]})}>Clear comparison</button>
</div>
<div className="compareScroll" role="region" aria-label="Scrollable product comparison" tabIndex={0}>
<div className="compareTable" role="table" aria-label="Product comparison" style={{"--comparison-columns":compared.length} as import("react").CSSProperties}>
<div role="row">
<b role="columnheader">Field</b>{compared.map(item=>
<b role="columnheader" key={item.id}>{item.name}</b>)}</div>{[["Vendor",(item:typeof items[number])=>item.vendor],["Category",(item:typeof items[number])=>item.category],["Observed",(item:typeof items[number])=>item.observedAt],["Price evidence",(item:typeof items[number])=>item.price?`${item.price.currency} ${item.price.amount}`:"Not recorded"],["Verification",(item:typeof items[number])=>item.verification.replaceAll("_"," ")]].map(([label,get])=>
<div role="row" key={String(label)}>
<b role="rowheader">{String(label)}</b>{compared.map(item=>
<span role="cell" key={item.id}>{(get as (x:typeof items[number])=>string)(item)}</span>)}</div>)}</div>
</div>
</section>:null}
    <section className="scopeBrief">
<div>
<small>RFQ / SCOPE PREPARATION</small>
<h3>Package the question before requesting a quote.</h3>
<p>This export stays on your device until you choose to share it.</p>
</div>
<div>
<label>Delivery geography<input maxLength={180} value={region} onChange={event=>persist({region:event.target.value})} placeholder="Country, city or site"/>
</label>
<label>Quantity or scope<input maxLength={2000} value={quantity} onChange={event=>persist({quantity:event.target.value})} placeholder="Describe quantity or measured scope"/>
</label>
<label>Requirements and exclusions<textarea maxLength={10000} value={notes} onChange={event=>persist({notes:event.target.value})} placeholder="Performance, samples, documents, installation, exclusions…"/>
</label>
<button type="button" disabled={!canExportProcurement(draft)} aria-describedby="scope-export-help" onClick={exportBrief}>Export scope brief ({pack.length} {pack.length===1?"record":"records"})</button>
<p id="scope-export-help">{canExportProcurement(draft)?"Export your requirements with or without supplier records.":"Add a quantity, requirement or supplier record to export your brief."}</p>
</div>
</section>
    <QuoteComparison/>
  </section>
}
