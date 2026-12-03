export const costComponents=["base","freight","duty","tax","installation","other"] as const;
export type CostComponent=typeof costComponents[number];
export type QuoteRecord={id:string;label:string;supplierRef:string;geography:string;currency:string;observedAt:string;validUntil:string;source:"supplier-quote"|"supplier-estimate"|"catalog-observation";maturity:"budgetary"|"indicative"|"formal-quote";confidence:"low"|"medium"|"high";components:Record<CostComponent,number>;exclusions:string;reviewerRole:string;reviewState:"unreviewed"|"commercial-review"|"approved-for-order";createdAt:string};
export const QUOTE_STORAGE_KEY="mosque-build.quote-comparison.v1";
export const MAX_QUOTES=6;
export const MAX_QUOTE_AMOUNT=1_000_000_000_000;
export const emptyComponents=():Record<CostComponent,number>=>({base:0,freight:0,duty:0,tax:0,installation:0,other:0});
export const blankQuote=():QuoteRecord=>({id:"",label:"",supplierRef:"",geography:"",currency:"",observedAt:"",validUntil:"",source:"supplier-quote",maturity:"formal-quote",confidence:"medium",components:emptyComponents(),exclusions:"",reviewerRole:"",reviewState:"unreviewed",createdAt:""});
export const validQuoteDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}T00:00:00Z`))&&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;
/** This calculator supports entered amounts to two decimal places, not currency-specific precision. */
export function quoteMinorUnits(value:number):number|null {
  if(!Number.isFinite(value)||value<0||value>MAX_QUOTE_AMOUNT)return null;
  const units=Math.round(value*100);
  return Number.isSafeInteger(units)&&Number(value.toFixed(2))===value?units:null;
}
export function landedTotal(quote:QuoteRecord):number|null {
  let total=0;
  for(const key of costComponents){const units=quoteMinorUnits(quote.components[key]);if(units===null)return null;total+=units}
  return Number.isSafeInteger(total)?total/100:null;
}
export const quoteGaps=(quote:QuoteRecord)=>[
  !quote.label.trim()?"quote label":quote.label.length>180?"quote label of 180 characters or fewer":"",
  !quote.supplierRef.trim()?"supplier reference":quote.supplierRef.length>180?"supplier reference of 180 characters or fewer":"",
  !quote.geography.trim()?"geography":quote.geography.length>180?"geography of 180 characters or fewer":"",
  !/^[A-Z]{3}$/i.test(quote.currency.trim())?"three-letter currency code":"",
  !quote.observedAt?"observed date":!validQuoteDate(quote.observedAt)?"valid observed date":"",
  quote.validUntil&&!validQuoteDate(quote.validUntil)?"valid end date":"",
  validQuoteDate(quote.observedAt)&&validQuoteDate(quote.validUntil)&&quote.validUntil<quote.observedAt?"valid-until date on or after the observed date":"",
  !quote.exclusions.trim()?"exclusions or ‘none stated’":quote.exclusions.length>2000?"exclusions of 2,000 characters or fewer":"",
  !quote.reviewerRole.trim()?"responsible reviewer role":quote.reviewerRole.length>180?"reviewer role of 180 characters or fewer":"",
  !Number.isFinite(quote.components.base)||quote.components.base<=0?"positive base amount":"",
  costComponents.some(key=>quoteMinorUnits(quote.components[key])===null)?"non-negative amounts up to 1,000,000,000,000 with at most two decimal places":"",
].filter(Boolean);
export const currenciesMatch=(quotes:QuoteRecord[])=>quotes.every(quote=>/^[A-Z]{3}$/i.test(quote.currency.trim()))&&new Set(quotes.map(quote=>quote.currency.trim().toUpperCase())).size<=1;
export const quoteValidityPassed=(quote:QuoteRecord,today:string)=>validQuoteDate(today)&&validQuoteDate(quote.validUntil)&&quote.validUntil<today;
const textFields=["id","label","supplierRef","geography","currency","observedAt","validUntil","exclusions","reviewerRole","createdAt"] as const;
const sources=["supplier-quote","supplier-estimate","catalog-observation"],maturities=["budgetary","indicative","formal-quote"],confidences=["low","medium","high"],reviewStates=["unreviewed","commercial-review","approved-for-order"];
export function checkedQuotes(value:unknown):QuoteRecord[]{
  if(!Array.isArray(value)||value.length>MAX_QUOTES)throw new Error("Use a comparison containing no more than six quotes.");
  const ids=new Set<string>();
  for(const item of value){
    if(!item||typeof item!=="object"||Array.isArray(item))throw new Error("A quote record is unreadable.");
    const quote=item as QuoteRecord;
    if(!textFields.every(field=>typeof quote[field]==="string")||!quote.id.trim()||quote.id.length>100||ids.has(quote.id)||!Number.isFinite(Date.parse(quote.createdAt))||!sources.includes(quote.source)||!maturities.includes(quote.maturity)||!confidences.includes(quote.confidence)||!reviewStates.includes(quote.reviewState)||!quote.components||Array.isArray(quote.components)||costComponents.some(key=>typeof quote.components[key]!=="number")||quoteGaps(quote).length)throw new Error("A quote has incomplete evidence, invalid amounts or dates, or a repeated identifier.");
    ids.add(quote.id);
  }
  return value as QuoteRecord[];
}
export function readQuoteComparison(storage:Pick<Storage,"getItem">){
  const raw=storage.getItem(QUOTE_STORAGE_KEY);
  if(raw===null)return {raw,quotes:[] as QuoteRecord[]};
  try {if(raw.length>100_000)throw new Error();return {raw,quotes:checkedQuotes(JSON.parse(raw))}}
  catch {throw new Error("The saved quote comparison needs review. Its original records have been kept. Download your original records from My project before repairing or replacing them.")}
}
export function saveQuoteComparison(storage:Pick<Storage,"getItem"|"setItem">,quotes:QuoteRecord[],expected:string|null|undefined){
  checkedQuotes(quotes);
  if(expected===undefined)throw new Error("The saved comparison has not been read. Keep your entered quote and try loading again.");
  if(storage.getItem(QUOTE_STORAGE_KEY)!==expected)throw new Error("Another tab changed the quote comparison. Your entered quote is still here. Reload the saved comparison before trying again.");
  const raw=JSON.stringify(quotes);storage.setItem(QUOTE_STORAGE_KEY,raw);return raw;
}
export function quoteComparisonExport(quotes:QuoteRecord[]){
  checkedQuotes(quotes);
  return {schemaVersion:"mosque.build/quote-comparison@1",status:"executable",exportedAt:new Date().toISOString(),currencyComparable:currenciesMatch(quotes),quotes:quotes.map(quote=>({...quote,landedTotal:landedTotal(quote)})),boundary:"User-entered commercial evidence only. Amounts support two decimal places; no currency conversion. Verify supplier identity, scope, arithmetic, currency, tax, duty, availability, terms and approval before commitment."};
}
