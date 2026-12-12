"use client";
import {componentLimits,componentLabels,componentRecipes,defaultBuildingComponents,type BuildingParameters,type BuildingComponents} from "@/lib/parametric-building";
export function BuildingComponentEditor({draft,onChange}:{draft:BuildingParameters;onChange:(next:BuildingParameters)=>void}){
 const c=draft.components??defaultBuildingComponents(draft.presetId);
 const patch=(values:Partial<BuildingComponents>)=>onChange({...draft,components:{...c,...values}});
 return <details className="buildingComponentsPanel"><summary>Courtyard, columns, arcade, screens and roof lights</summary>
 <p>These components generate geometry in the applied model, plan and exports. They are original design studies, not surveyed historic details or engineered assemblies.</p>
 <div className="buildingComponentRecipes" aria-label="Component starting points">{componentRecipes.map(recipe=><button type="button" key={recipe.id} onClick={()=>onChange({...draft,...(recipe.id==="roof-light-grid"?{roof:"flat" as const}:{}),...(recipe.id==="deep-arrival"||recipe.id==="pointed-arcade"||recipe.id==="straight-lintel"?{arcade:true}:{}),components:{...c,...recipe.patch}})}><b>{recipe.name}</b><small>{recipe.description}</small></button>)}</div>
 <fieldset><legend>Component dimensions and profiles</legend><div className="buildingComponentFields">{Object.entries(componentLimits).map(([key,[min,max,step]])=><label key={key}>{componentLabels[key as keyof typeof componentLimits]}<input type="number" required min={min} max={max} step={step} value={Number.isFinite(c[key as keyof typeof componentLimits])?c[key as keyof typeof componentLimits]:""} onChange={e=>patch({[key]:e.target.valueAsNumber})}/></label>)}
 <label>Column cross-section<select value={c.columnProfile} onChange={e=>patch({columnProfile:e.target.value as BuildingComponents["columnProfile"]})}><option value="round">Round</option><option value="octagonal">Octagonal</option><option value="square">Square</option></select></label>
 <label>Arcade opening profile<select value={c.archProfile} onChange={e=>patch({archProfile:e.target.value as BuildingComponents["archProfile"]})}><option value="segmental">Segmental curve</option><option value="pointed">Angular pointed</option><option value="lintel">Straight lintel</option></select></label>
 <label>Window screen pattern<select value={c.screenPattern} onChange={e=>patch({screenPattern:e.target.value as BuildingComponents["screenPattern"]})}><option value="none">No screen</option><option value="square">Square apertures</option><option value="diamond">Diamond apertures</option></select></label></div></fieldset>
 <p className="buildingComponentNote">Zero courtyard depth removes the court; zero column rows removes the interior grid. Arrival dimensions apply when the arcade is enabled. Roof lights require a flat deck. Screens occupy side windows only. Glazing, guard protection, drainage, foundations and structural connections still need design.</p>
 </details>;
}
