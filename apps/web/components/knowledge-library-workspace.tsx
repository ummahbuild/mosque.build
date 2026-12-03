"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {
  createKnowledgeItem,filterKnowledgeItems,kinds,knowledgeGapCsv,libraryMetrics,
  MAX_KNOWLEDGE_ITEMS,readKnowledgeLibrary,saveKnowledgeHandoff,saveKnowledgeLibrary,starterNeeds,
  type KnowledgeItem,type KnowledgeLibrary,
} from "@/lib/knowledge-library";
import "./knowledge-library-workspace.css";

function download(name:string,text:string,type:string) {
  const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  // Keep the URL alive until the browser has consumed the download request.
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function KnowledgeLibraryWorkspace() {
  const [library,setLibrary]=useState<KnowledgeLibrary|null>(null);
  const [query,setQuery]=useState(""),[kind,setKind]=useState("All");
  const [view,setView]=useState<"requests"|"inventory"|"review">("requests");
  const [form,setForm]=useState(createKnowledgeItem),[message,setMessage]=useState("");
  const [loadError,setLoadError]=useState(""),[saveError,setSaveError]=useState("");
  const savedRaw=useRef<string|null|undefined>(undefined);
  function load() {
    try {
      const loaded=readKnowledgeLibrary(localStorage);
      savedRaw.current=loaded.raw;setLibrary(loaded.library);setLoadError("");
    } catch(error) {
      setLoadError(error instanceof Error && error.message.startsWith("The saved library") ? error.message : "This browser could not access your library plan. Allow browser storage and try again. Your saved records have not been changed.");
    }
  }
  useEffect(()=>{load()},[]);
  useEffect(()=>{
    const refresh=()=>{
      if(saveError){setMessage("The catalog updated the saved plan. Export your unsaved changes before reloading to compare.");return}
      load();
    };
    window.addEventListener("mosque-build:knowledge-library-change",refresh);
    return ()=>window.removeEventListener("mosque-build:knowledge-library-change",refresh);
  },[saveError]);
  useEffect(()=>{
    if(!saveError)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=""};
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[saveError]);
  function persist(next:KnowledgeLibrary) {
    const value={...next,updatedAt:new Date().toISOString()};
    setLibrary(value);setMessage("");
    try {
      savedRaw.current=saveKnowledgeLibrary(localStorage,value,savedRaw.current);
      setSaveError("");dispatchEvent(new Event("mosque-build:project-change"));return true;
    } catch(error) {
      const detail=error instanceof Error && /^(Another tab|The saved library|A library plan|Use whole)/.test(error.message) ? error.message : "This browser could not save your changes. Free some browser storage or allow site storage, then try again.";
      setSaveError(detail);return false;
    }
  }
  function add(item:KnowledgeItem) {
    if(!library || !item.title.trim()){setMessage("Add a clear resource or collection name first.");return}
    if(library.items.length>=MAX_KNOWLEDGE_ITEMS){setMessage("This plan has reached its 200-need limit. Export it or remove a need before adding another.");return}
    const saved=persist({...library,items:[...library.items,{...item,title:item.title.trim()}]});
    setForm(createKnowledgeItem());
    if(saved)setMessage("Need added and saved on this device.");
  }
  const patchItem=(id:string,patch:Partial<KnowledgeItem>)=>library&&persist({...library,items:library.items.map(x=>x.id===id?{...x,...patch}:x)});
  const remove=(id:string)=>library&&persist({...library,items:library.items.filter(x=>x.id!==id)});
  function addTemplate(index:number) {
    const seed=starterNeeds[index];
    if(!library||library.items.some(x=>x.title===seed.title))return;
    add(createKnowledgeItem({...seed,quantity:1,priority:"useful"}));
  }
  const visible=useMemo(()=>library?filterKnowledgeItems(library,query,kind,view):[],[library,kind,query,view]);
  if(loadError)return <section className="knowledgeWorkspace" aria-labelledby="knowledge-load-title">
<h2 id="knowledge-load-title">Your library plan needs attention</h2>
<p role="alert">{loadError}</p>
<div className="knowledgeActions">
<button type="button" onClick={load}>Try loading again</button>
<Link href="/my-project#project-data-title" className="button">Recover saved records in My project</Link>
</div>
</section>;
  if(!library)return <section className="knowledgeWorkspace" role="status">Preparing the knowledge library…</section>;
  const metrics=libraryMetrics(library),atLimit=library.items.length>=MAX_KNOWLEDGE_ITEMS;
  function handoff() {
    if(!library)return false;
    try {saveKnowledgeHandoff(localStorage,library);setMessage("Unmet library needs prepared for Marketplace verification.");return true}
    catch {setMessage("The sourcing brief could not be saved. Allow site storage or free some space, then try again. Your library plan is still available here.");return false}
  }
  function exportJson() {
    download("mosque-build-knowledge-library.json",JSON.stringify({...library,notice:"Planning record only; no scholarly approval, waqf classification, seller endorsement, price or availability claim."},null,2),"application/json");
    setMessage("Library plan download requested. Keep this file as a backup of the changes shown here.");
  }
  function exportCsv() {
    if(!library)return;
    download("mosque-build-library-gap-register.csv",knowledgeGapCsv(library),"text/csv;charset=utf-8");setMessage("Gap register download requested.");
  }
  return <section className="knowledgeWorkspace" aria-labelledby="knowledge-title">
<header>
<div>
<div className="eyebrow dark">KNOWLEDGE RESOURCE WORKSPACE</div>
<h2 id="knowledge-title">Plan the collection before asking people to give.</h2>
<p>Record explicit community needs, editions, languages, quantities, existing stock and review state. Nothing below is a recommendation or public wishlist until accountable reviewers approve it.</p>
</div>
<div className="knowledgeMetrics">
<div>
<b>{library.items.length}</b>
<span>needs</span>
</div>
<div>
<b>{metrics.gaps}</b>
<span>copy gap</span>
</div>
<div>
<b>{metrics.readiness}%</b>
<span>curator reviewed</span>
</div>
</div>
</header>{saveError&&<aside className="knowledgeSaveError" role="alert">
<h3>Changes are not saved on this device</h3>
<p>{saveError}</p>
<p>Keep this page open. You can retry saving or export the changes shown here before leaving.</p>
<div>
<button type="button" onClick={()=>{if(persist(library))setMessage("Library plan saved on this device.")}}>Retry saving</button>
<button type="button" onClick={exportJson}>Export unsaved plan</button>
</div>
</aside>}<section className="curatorBrief">
<div>
<label>Accountable curator role<input maxLength={180} value={library.curatorRole} onChange={e=>persist({...library,curatorRole:e.target.value})} placeholder="Role, not a person’s name"/>
</label>
<label>Circulation model<select value={library.circulation} onChange={e=>persist({...library,circulation:e.target.value as KnowledgeLibrary["circulation"]})}>
<option value="not-decided">Not decided</option>
<option value="reference-only">Reference only</option>
<option value="lending">Lending</option>
<option value="mixed">Mixed</option>
</select>
</label>
<label>Storage assessment<select value={library.storage} onChange={e=>persist({...library,storage:e.target.value as KnowledgeLibrary["storage"]})}>
<option value="not-assessed">Not assessed</option>
<option value="limited">Limited</option>
<option value="adequate">Adequate</option>
</select>
</label>
</div>
<label>Declared curriculum and community requests<textarea rows={3} maxLength={500} value={library.curriculum} onChange={e=>persist({...library,curriculum:e.target.value})} placeholder="Record who requested what, the intended program, and what requires scholarly or safeguarding review."/>
</label>
</section>
<section className="starterBundles">
<header>
<div>
<small>START FROM A NEED</small>
<h3>Neutral planning templates</h3>
</div>
<span>{starterNeeds.length} templates</span>
</header>
<div>{starterNeeds.map((x,i)=>
<button type="button" key={x.title} disabled={atLimit||library.items.some(y=>y.title===x.title)} aria-describedby={atLimit?"knowledge-limit":undefined} onClick={()=>addTemplate(i)}>
<b>{x.title}</b>
<span>{x.kind} · {x.audience}</span>
<i>{library.items.some(y=>y.title===x.title)?"Added":"Add template"}</i>
</button>)}</div>
</section>
<section className="knowledgeAdd">
<div>
<small>ADD A SPECIFIC NEED</small>
<h3>Describe the requested work, edition or collection.</h3>
</div>
<form className="knowledgeForm" onSubmit={e=>{e.preventDefault();add(form)}}>
<label>Resource or collection name<input required maxLength={180} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Use the exact requested title when known"/>
</label>
<label>Content type<select value={form.kind} onChange={e=>setForm({...form,kind:e.target.value as KnowledgeItem["kind"]})}>{kinds.map(x=>
<option key={x}>{x}</option>)}</select>
</label>
<label>Language<input maxLength={80} value={form.language} onChange={e=>setForm({...form,language:e.target.value})} placeholder="Explicit requirement"/>
</label>
<label>Audience<input maxLength={80} value={form.audience} onChange={e=>setForm({...form,audience:e.target.value})}/>
</label>
<label>Requested copies<input type="number" min="1" max="10000" step="1" required value={form.quantity} onChange={e=>setForm({...form,quantity:Number(e.target.value)})}/>
</label>
<label>Copies already held<input type="number" min="0" max="10000" step="1" required value={form.owned} onChange={e=>setForm({...form,owned:Number(e.target.value)})}/>
</label>
<button type="submit" disabled={atLimit} aria-describedby="knowledge-limit">Add need</button>
</form>
<p id="knowledge-limit">{atLimit?"This plan has reached its 200-need limit. Export it or remove a need before adding another.":`${library.items.length} of 200 needs used. Copy counts must be whole numbers, up to 10,000.`}</p>
</section>
<div className="knowledgeTools">
<label>Search plan<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title, language, audience…"/>
</label>
<label>Content type<select value={kind} onChange={e=>setKind(e.target.value)}>
<option>All</option>{kinds.map(x=>
<option key={x}>{x}</option>)}</select>
</label>
<nav aria-label="Library views">
<button type="button" aria-pressed={view==="requests"} onClick={()=>setView("requests")}>Requests</button>
<button type="button" aria-pressed={view==="inventory"} onClick={()=>setView("inventory")}>Inventory</button>
<button type="button" aria-pressed={view==="review"} onClick={()=>setView("review")}>Needs review</button>
</nav>
</div>
<p className="knowledgeResult" role="status">
<b>{visible.length}</b> of {library.items.length} needs shown · {metrics.gaps} copies remain unfilled</p>{visible.length?<div className="knowledgeGrid">{visible.map(x=>
<article key={x.id}>
<header>
<span>{x.kind}</span>
<b data-review={x.reviewState}>{x.reviewState.replaceAll("-"," ")}</b>
</header>
<h3>{x.title}</h3>
<p>{x.language||"Language not recorded"} · {x.audience||"Audience not recorded"} · {x.format}</p>
<div className="copyProgress">
<span style={{width:`${Math.min(100,x.owned/x.quantity*100)}%`}}/>
<b>{x.owned} held / {x.quantity} requested</b>
</div>
<div className="itemFields">
<label>Edition / ISBN / catalog reference<input maxLength={180} value={x.editionRef} onChange={e=>patchItem(x.id,{editionRef:e.target.value})}/>
</label>
<label>Evidence or request reference<input maxLength={300} value={x.sourceRef} onChange={e=>patchItem(x.id,{sourceRef:e.target.value})}/>
</label>
<label>Copies held<input key={x.owned} type="number" min="0" max="10000" step="1" required defaultValue={x.owned} onBlur={e=>{if(e.currentTarget.checkValidity())patchItem(x.id,{owned:Number(e.currentTarget.value)});else{setMessage("Copies held was not saved. Enter a whole number from 0 to 10,000.");e.currentTarget.reportValidity()}}}/>
</label>
<label>Priority<select value={x.priority} onChange={e=>patchItem(x.id,{priority:e.target.value as KnowledgeItem["priority"]})}>
<option value="essential">Essential</option>
<option value="useful">Useful</option>
<option value="future">Future</option>
</select>
</label>
<label>Review state<select value={x.reviewState} onChange={e=>patchItem(x.id,{reviewState:e.target.value as KnowledgeItem["reviewState"]})}>
<option value="needs-curator-review">Needs curator review</option>
<option value="curator-reviewed">Curator reviewed</option>
<option value="scholarly-review-required">Scholarly review required</option>
</select>
</label>
</div>
<footer>
<button type="button" onClick={()=>remove(x.id)}>Remove from plan</button>
</footer>
</article>)}</div>:<div className="workspaceEmpty">
<h3>No needs match this view.</h3>
<p>Add a template, enter a specific request, or reset the filters.</p>
<button type="button" onClick={()=>{setQuery("");setKind("All");setView("requests")}}>Reset view</button>
</div>}<section className="knowledgeActions">
<div>
<button type="button" disabled={!library.items.length} onClick={exportJson}>Export portable plan</button>
<button type="button" disabled={!library.items.length} onClick={exportCsv}>Export gap register</button>
</div>
<div>
<button type="button" disabled={!metrics.gaps} onClick={handoff}>Prepare sourcing brief</button>
<Link href="/marketplace" className="button" aria-disabled={!metrics.gaps} onClick={e=>{if(!metrics.gaps||!handoff())e.preventDefault()}}>Verify unmet needs in Marketplace</Link>
</div>
<p>{metrics.gaps?"Prepare the missing copies for sourcing; verify editions and availability before buying.":"Sourcing becomes available when requested copies exceed copies already held."}</p>
</section>
<p aria-live="polite" role="status">{message}</p>
<aside className="knowledgeBoundary">
<b>Giving, content and waqf boundary</b>
<p>Confirm every exact work, edition, translation, script, translator/editor, publisher, age suitability, accessibility and religious-content decision with accountable curators and qualified scholarly review where required. Verify sellers, rights, condition, prices, shipping and availability directly. A library gift or restricted education fund is not classified as waqf by this tool; obtain jurisdiction-specific legal, governance, tax and qualified Shariah review.</p>
</aside>
</section>}
