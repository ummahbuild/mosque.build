"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {blankQuote,costComponents,currenciesMatch,landedTotal,MAX_QUOTES,MAX_QUOTE_AMOUNT,quoteComparisonExport,quoteGaps,quoteValidityPassed,readQuoteComparison,saveQuoteComparison,type CostComponent,type QuoteRecord} from "@/lib/landed-cost";
import "./quote-comparison.css";

const labels:Record<CostComponent,string>={base:"Base quote",freight:"Freight",duty:"Duty / import",tax:"Tax",installation:"Installation",other:"Other allowance"};
const blankAmounts=():Record<CostComponent,string>=>({base:"",freight:"",duty:"",tax:"",installation:"",other:""});
const sourceLabels={"supplier-quote":"Supplier quote","supplier-estimate":"Supplier estimate","catalog-observation":"Catalog observation"};
export function QuoteComparison(){
  const [quotes,setQuotes]=useState<QuoteRecord[]>([]),[fields,setFields]=useState(blankQuote),[amounts,setAmounts]=useState(blankAmounts);
  const [message,setMessage]=useState(""),[ready,setReady]=useState(false),[loadError,setLoadError]=useState(""),[saveError,setSaveError]=useState("");
  const savedRaw=useRef<string|null|undefined>(undefined);
  const draft=useMemo(()=>({...fields,components:Object.fromEntries(costComponents.map(key=>[key,amounts[key].trim()===""?0:Number(amounts[key])])) as Record<CostComponent,number>}),[fields,amounts]);
  function load(){
    try {const saved=readQuoteComparison(localStorage);savedRaw.current=saved.raw;setQuotes(saved.quotes);setLoadError("");setSaveError("")}
    catch(error){setLoadError(error instanceof Error&&error.message.startsWith("The saved quote")?error.message:"This browser could not access your saved quotes. Allow site storage, then try again. The original records have not changed.")}
    setReady(true);
  }
  useEffect(()=>{load()},[]);
  function persist(next:QuoteRecord[]){
    try {savedRaw.current=saveQuoteComparison(localStorage,next,savedRaw.current);setQuotes(next);setSaveError("");dispatchEvent(new Event("mosque-build:project-change"));return true}
    catch(error){setSaveError(error instanceof Error&&/^(Another tab|The saved comparison|Use a comparison|A quote)/.test(error.message)?error.message:"This browser could not save the comparison. Your entered quote and saved list have been kept. Allow site storage or free some space, then try again.");setMessage("");return false}
  }
  const set=(field:keyof QuoteRecord,value:unknown)=>setFields(current=>({...current,[field]:value}));
  const gaps=quoteGaps(draft),sameCurrency=currenciesMatch(quotes),totals=useMemo(()=>quotes.map(quote=>landedTotal(quote)),[quotes]),draftTotal=landedTotal(draft);
  const now=new Date(),today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
  function save(){
    if(quotes.length>=MAX_QUOTES){setMessage("The comparison holds six quotes. Export it or remove a saved quote before adding another. Your entered quote is still here.");return}
    if(gaps.length){setMessage(`Complete: ${gaps.join(", ")}.`);return}
    const record={...draft,id:crypto.randomUUID(),currency:draft.currency.trim().toUpperCase(),createdAt:new Date().toISOString()};
    if(persist([...quotes,record])){setFields(blankQuote());setAmounts(blankAmounts());setMessage("Quote saved for comparison on this device. Amounts remain user-entered evidence.")}
  }
  function remove(id:string){if(persist(quotes.filter(quote=>quote.id!==id)))setMessage("Quote removed from this device’s comparison.")}
  function exportQuotes(){
    const payload=quoteComparisonExport(quotes),url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"})),link=document.createElement("a");
    link.href=url;link.download="mosque-build-quote-comparison.json";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage("Quote comparison download requested. Source details and entered amounts are included.");
  }
  if(!ready)return <p role="status">Preparing quote comparison…</p>;
  if(loadError)return <section className="quoteWorkspace quoteRecovery" aria-labelledby="quote-recovery-title">
<h2 id="quote-recovery-title">Your saved quotes need attention</h2>
<p role="alert">{loadError}</p>
<div>
<button type="button" onClick={load}>Try loading quotes again</button>
<Link className="button" href="/my-project#project-data-title">Recover original quote records</Link>
</div>
</section>;
  return <section className="quoteWorkspace" aria-labelledby="quote-heading">
<header>
<div>
<small>LANDED-COST WORKSPACE</small>
<h2 id="quote-heading">Compare complete quotes—not headline prices.</h2>
<p>Enter evidence exactly as received. The calculator only adds entered components; it does not estimate missing tax, duty, freight, installation or currency conversion.</p>
</div>
<div>
<b>{quotes.length}/6</b>
<span>quotes saved</span>
</div>
</header>{saveError&&<aside className="quoteRecovery" role="alert">
<h3>The comparison was not changed</h3>
<p>{saveError}</p>
<p>Your entered quote remains in the form. Reloading the saved comparison below keeps that form in place; a full page reload would discard an unsaved form.</p>
<button type="button" onClick={load}>Reload saved comparison</button>
</aside>}<div className="quoteLayout">
<form onSubmit={event=>{event.preventDefault();save()}}>
<h3>Add quote evidence</h3>
<div className="quotePair">
<label>Quote label<input required maxLength={180} value={draft.label} onChange={event=>set("label",event.target.value)} placeholder="e.g. Carpet scope A"/>
</label>
<label>Supplier reference—not contact details<input required maxLength={180} value={draft.supplierRef} onChange={event=>set("supplierRef",event.target.value)} placeholder="Company or quote reference"/>
</label>
</div>
<div className="quotePair">
<label>Delivery geography<input required maxLength={180} value={draft.geography} onChange={event=>set("geography",event.target.value)} placeholder="Country / city"/>
</label>
<label>Currency code<input required pattern="[A-Za-z]{3}" title="Use a three-letter currency code" value={draft.currency} maxLength={3} onChange={event=>set("currency",event.target.value.replace(/[^a-z]/gi,""))} placeholder="USD"/>
</label>
</div>
<div className="quotePair">
<label>Observed / received date<input type="date" required value={draft.observedAt} onChange={event=>set("observedAt",event.target.value)}/>
</label>
<label>Valid until, if stated<input type="date" min={draft.observedAt||undefined} value={draft.validUntil} onChange={event=>set("validUntil",event.target.value)}/>
</label>
</div>
<div className="quoteTriplet">
<label>Source<select value={draft.source} onChange={event=>set("source",event.target.value)}>
<option value="supplier-quote">Supplier quote</option>
<option value="supplier-estimate">Supplier estimate</option>
<option value="catalog-observation">Catalog observation</option>
</select>
</label>
<label>Maturity<select value={draft.maturity} onChange={event=>set("maturity",event.target.value)}>
<option value="budgetary">Budgetary</option>
<option value="indicative">Indicative</option>
<option value="formal-quote">Formal quote</option>
</select>
</label>
<label>Confidence<select value={draft.confidence} onChange={event=>set("confidence",event.target.value)}>
<option value="low">Low</option>
<option value="medium">Medium</option>
<option value="high">High</option>
</select>
</label>
</div>
<fieldset>
<legend>Entered landed-cost components</legend>
<p className="quoteAmountHelp" id="quote-amount-help">Amounts support up to two decimal places, with no currency conversion. Blank optional components count as zero; record missing or excluded charges below. Verify the three-letter currency code against the source document.</p>
<div className="componentGrid">{costComponents.map(component=>
<label key={component}>{labels[component]}<input type="number" min={component==="base"?"0.01":"0"} max={MAX_QUOTE_AMOUNT} required={component==="base"} step="0.01" inputMode="decimal" aria-describedby="quote-amount-help" value={amounts[component]} onChange={event=>setAmounts(current=>({...current,[component]:event.target.value}))}/>
</label>)}</div>
<output>Entered total <b>{draft.currency.toUpperCase()||"—"} {draftTotal===null?"Check amounts":draftTotal.toLocaleString(undefined,{maximumFractionDigits:2})}</b>
</output>
</fieldset>
<label>Exclusions or “none stated”<textarea required maxLength={2000} rows={3} value={draft.exclusions} onChange={event=>set("exclusions",event.target.value)} placeholder="Record what the quote leaves out or says nothing about"/>
</label>
<div className="quotePair">
<label>Responsible reviewer role<input required maxLength={180} value={draft.reviewerRole} onChange={event=>set("reviewerRole",event.target.value)} placeholder="Procurement lead / quantity surveyor"/>
</label>
<label>Review state<select value={draft.reviewState} onChange={event=>set("reviewState",event.target.value)}>
<option value="unreviewed">Unreviewed</option>
<option value="commercial-review">Commercial review</option>
<option value="approved-for-order">Approved for order by project team</option>
</select>
</label>
</div>
<button type="submit" disabled={quotes.length>=MAX_QUOTES} aria-describedby="quote-limit-help">{quotes.length>=MAX_QUOTES?"Six-quote limit reached":"Add quote to comparison"}</button>
<p id="quote-limit-help" className="quoteGaps">{quotes.length>=MAX_QUOTES?"Export this comparison or remove a saved quote to add another. Your entered quote remains in the form.":"Up to six quotes can be compared. Each needs its own source and review details."}</p>
<p className="quoteGaps">{gaps.length?`Still needed: ${gaps.join(", ")}.`:"Required evidence complete."}</p>
</form>
<section className="quoteResults" aria-label="Saved quote comparison">
<header>
<h3>Normalized comparison</h3>
<button type="button" disabled={!quotes.length} onClick={exportQuotes}>Export comparison</button>
</header>{quotes.length&&!sameCurrency?<div className="currencyWarning" role="alert">Currencies differ. Totals are not ranked or converted; compare within one currency or attach an accountable dated exchange-rate source.</div>:null}{quotes.length?<div className="quoteCards">{quotes.map((quote,index)=>
<article key={quote.id}>
<header>
<div>
<small>{quote.maturity.replace("-"," ")} · {quote.confidence} confidence</small>
<h4>{quote.label}</h4>
<span>{quote.supplierRef}</span>
</div>
<button type="button" onClick={()=>remove(quote.id)} aria-label={`Remove ${quote.label}`}>Remove</button>
</header>
<strong>{quote.currency} {totals[index]?.toLocaleString(undefined,{maximumFractionDigits:2})??"Check amounts"}</strong>
<dl>
<div>
<dt>Source</dt>
<dd>{sourceLabels[quote.source]}</dd>
</div>
<div>
<dt>Geography</dt>
<dd>{quote.geography}</dd>
</div>
<div>
<dt>Observed</dt>
<dd>{quote.observedAt}</dd>
</div>
<div>
<dt>Valid until</dt>
<dd>{quote.validUntil||"Not stated"}</dd>
</div>
<div>
<dt>Review</dt>
<dd>{quote.reviewState.replaceAll("-"," ")}</dd>
</div>
</dl>{quoteValidityPassed(quote,today)&&<p className="quoteValidity">The stated validity date has passed. Confirm the quote with its supplier before relying on these amounts.</p>}<details>
<summary>Components and exclusions</summary>
<ul>{costComponents.map(component=>
<li key={component}>
<span>{labels[component]}</span>
<b>{quote.currency} {quote.components[component].toLocaleString()}</b>
</li>)}</ul>
<p>
<b>Exclusions:</b> {quote.exclusions}</p>
<p>
<b>Reviewer role:</b> {quote.reviewerRole}</p>
</details>
</article>)}</div>:<div className="quoteEmpty">
<h3>No quote evidence saved yet.</h3>
<p>Add a received quote or estimate. Do not enter marketplace search results as supplier quotes.</p>
</div>}</section>
</div>{message?<p className="builderMessage" role="status" aria-live="polite">{message}</p>:null}<footer>
<b>Commercial boundary</b>
<p>“Approved for order” records a project-team state only. mosque.build does not verify suppliers, quotes, exchange rates, tax, duty, availability, technical compliance, authority approval or payment instructions.</p>
</footer>
</section>}
