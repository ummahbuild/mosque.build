export const KNOWLEDGE_LIBRARY_KEY="mosque-build.knowledge-library.v1";
export const MAX_KNOWLEDGE_ITEMS=200;
export const MAX_LIBRARY_COPIES=10_000;
export const KNOWLEDGE_HANDOFF_KEY="mosque-build.marketplace-handoff.v1";
export const KNOWLEDGE_LIBRARY_SCHEMA="mosque.build/knowledge-library@1";
export type KnowledgeKind="Quran / translation"|"Tafsir"|"Hadith"|"Fiqh"|"Seerah"|"Arabic learning"|"Children / youth"|"New Muslim"|"Reference"|"Equipment";
export type ReviewState="needs-curator-review"|"curator-reviewed"|"scholarly-review-required";
export type KnowledgeItem={id:string;title:string;kind:KnowledgeKind;language:string;audience:string;format:string;quantity:number;owned:number;priority:"essential"|"useful"|"future";reviewState:ReviewState;editionRef:string;sourceRef:string;notes:string;};
export type KnowledgeLibrary={schema:string;status:"executable";updatedAt:string;curatorRole:string;curriculum:string;languages:string[];audiences:string[];storage:"not-assessed"|"limited"|"adequate";circulation:"reference-only"|"lending"|"mixed"|"not-decided";items:KnowledgeItem[];};
export const kinds:KnowledgeKind[]=["Quran / translation","Tafsir","Hadith","Fiqh","Seerah","Arabic learning","Children / youth","New Muslim","Reference","Equipment"];
export const starterNeeds:{kind:KnowledgeKind;title:string;audience:string;format:string}[]=[
  {kind:"Quran / translation",title:"Community-requested Quran or translation edition",audience:"General",format:"Print"},
  {kind:"Arabic learning",title:"Arabic learning class set",audience:"Learners",format:"Print / workbook"},
  {kind:"Children / youth",title:"Age-reviewed children and youth collection",audience:"Children / youth",format:"Print"},
  {kind:"New Muslim",title:"Curator-reviewed new Muslim starter set",audience:"New Muslims",format:"Print / accessible digital"},
  {kind:"Reference",title:"Imam and teacher reference collection",audience:"Teachers",format:"Print / digital"},
  {kind:"Equipment",title:"Accessible shelving and cataloguing supplies",audience:"Library team",format:"Equipment"}
];
export function createKnowledgeLibrary():KnowledgeLibrary{return {schema:KNOWLEDGE_LIBRARY_SCHEMA,status:"executable",updatedAt:new Date().toISOString(),curatorRole:"",curriculum:"",languages:[],audiences:[],storage:"not-assessed",circulation:"not-decided",items:[]}}
const clean=(value:unknown,max=180)=>typeof value==="string"?value.trim().slice(0,max):"";
export function safeKnowledgeLibrary(value:unknown):KnowledgeLibrary|null{if(!value||typeof value!=="object"||Array.isArray(value))return null;const x=value as Partial<KnowledgeLibrary>;if(x.schema!==KNOWLEDGE_LIBRARY_SCHEMA||!Array.isArray(x.items)||x.items.length>MAX_KNOWLEDGE_ITEMS)return null;const items=x.items.flatMap((raw,index)=>{if(!raw||typeof raw!=="object")return [];const item=raw as Partial<KnowledgeItem>,kind=kinds.includes(item.kind as KnowledgeKind)?item.kind as KnowledgeKind:"Reference";return [{id:clean(item.id,80)||`restored-${index}`,title:clean(item.title),kind,language:clean(item.language,80),audience:clean(item.audience,80),format:clean(item.format,80),quantity:libraryCopyCount(item.quantity,1),owned:libraryCopyCount(item.owned,0),priority:["essential","useful","future"].includes(String(item.priority))?item.priority as KnowledgeItem["priority"]:"useful",reviewState:["needs-curator-review","curator-reviewed","scholarly-review-required"].includes(String(item.reviewState))?item.reviewState as ReviewState:"needs-curator-review",editionRef:clean(item.editionRef),sourceRef:clean(item.sourceRef,300),notes:clean(item.notes,500)}]});return {...createKnowledgeLibrary(),...x,curatorRole:clean(x.curatorRole),curriculum:clean(x.curriculum,500),languages:Array.isArray(x.languages)?x.languages.map(v=>clean(v,80)).filter(Boolean).slice(0,20):[],audiences:Array.isArray(x.audiences)?x.audiences.map(v=>clean(v,80)).filter(Boolean).slice(0,20):[],items}}
export function libraryMetrics(library:KnowledgeLibrary){const requested=library.items.reduce((n,x)=>n+x.quantity,0),owned=library.items.reduce((n,x)=>n+Math.min(x.owned,x.quantity),0),gaps=library.items.reduce((n,x)=>n+Math.max(0,x.quantity-x.owned),0),reviewed=library.items.filter(x=>x.reviewState==="curator-reviewed").length;return {requested,owned,gaps,reviewed,readiness:library.items.length?Math.round((reviewed/library.items.length)*100):0}}
export function createKnowledgeItem(seed:Partial<KnowledgeItem>={}):KnowledgeItem{return {id:`knowledge-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,title:"",kind:"Reference",language:"",audience:"General",format:"Print",quantity:1,owned:0,priority:"useful",reviewState:"needs-curator-review",editionRef:"",sourceRef:"",notes:"",...seed}}


/** Browser storage is injected so denied access, quota errors and stale tabs are testable. */
type LibraryStorage = Pick<Storage, "getItem" | "setItem">;
export function libraryCopyCount(value: unknown, minimum: number): number {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(minimum, Math.min(MAX_LIBRARY_COPIES, Math.floor(count))) : minimum;
}
export function readKnowledgeLibrary(storage: Pick<Storage, "getItem">) {
  const raw = storage.getItem(KNOWLEDGE_LIBRARY_KEY);
  if (raw === null) return {raw, library: createKnowledgeLibrary()};
  let library: KnowledgeLibrary | null;
  try { library = safeKnowledgeLibrary(JSON.parse(raw)); } catch { library = null; }
  if (!library) throw new Error("The saved library plan could not be read. Its original record has been kept. Download your original records from My project before repairing or replacing it.");
  return {raw, library};
}
export function saveKnowledgeLibrary(storage: LibraryStorage, library: KnowledgeLibrary, expectedRaw: string | null | undefined) {
  if (expectedRaw === undefined) throw new Error("The saved library plan has not been read. Export your changes before reloading.");
  if (library.items.length > MAX_KNOWLEDGE_ITEMS) throw new Error("A library plan supports up to 200 needs. Export this plan before splitting it into smaller collections.");
  if (library.items.some(x => !Number.isInteger(x.quantity) || x.quantity < 1 || x.quantity > MAX_LIBRARY_COPIES || !Number.isInteger(x.owned) || x.owned < 0 || x.owned > MAX_LIBRARY_COPIES))
    throw new Error("Use whole copy counts: 1–10,000 requested and 0–10,000 held.");
  if (storage.getItem(KNOWLEDGE_LIBRARY_KEY) !== expectedRaw)
    throw new Error("Another tab changed the saved library plan. Export your changes, then reload to compare. The other tab’s plan has not been replaced.");
  const raw = JSON.stringify(library);
  storage.setItem(KNOWLEDGE_LIBRARY_KEY, raw);
  return raw;
}
export function filterKnowledgeItems(library: KnowledgeLibrary, query: string, kind: string, view: "requests" | "inventory" | "review") {
  const search = query.trim().toLocaleLowerCase();
  return library.items.filter(x => (kind === "All" || x.kind === kind)
    && (!search || `${x.title} ${x.kind} ${x.language} ${x.audience} ${x.notes}`.toLocaleLowerCase().includes(search))
    && (view !== "inventory" || x.owned > 0) && (view !== "review" || x.reviewState !== "curator-reviewed"));
}
export function knowledgeGapCsv(library: KnowledgeLibrary): string {
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    // Quoting alone does not prevent spreadsheet formulas, including leading whitespace/control characters.
    if (/^[\s\u0000-\u001f]*[=+\-@]/u.test(text) || /^[\t\r\n]/u.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const rows = [["Title","Kind","Language","Audience","Format","Requested","Owned","Gap","Priority","Review","Edition reference","Source reference"], ...library.items.map(x => [x.title,x.kind,x.language,x.audience,x.format,x.quantity,x.owned,Math.max(0,x.quantity-x.owned),x.priority,x.reviewState,x.editionRef,x.sourceRef])];
  return rows.map(row => row.map(cell).join(",")).join("\r\n");
}
export function createKnowledgeHandoff(library: KnowledgeLibrary) {
  const gaps = library.items.filter(x => x.quantity > x.owned);
  if (!gaps.length) return null;
  return {source:"knowledge-library",query:gaps[0].title,category:"All",quantity:gaps.map(x=>`${x.quantity-x.owned} × ${x.title}`).join("; ").slice(0,600),notes:"Verify exact edition, ISBN where applicable, language, script, translator/editor, publisher, content review, seller, rights, condition, landed cost and current availability.",createdAt:new Date().toISOString()};
}
export function saveKnowledgeHandoff(storage: Pick<Storage, "setItem">, library: KnowledgeLibrary) {
  const handoff = createKnowledgeHandoff(library);
  if (!handoff) throw new Error("All requested copies are already held. Add an unmet need before preparing a sourcing brief.");
  storage.setItem(KNOWLEDGE_HANDOFF_KEY, JSON.stringify(handoff));
  return handoff;
}
