import {readCadRecord} from "./cad-local-recovery";
import {parseProjectDraft} from "./project-draft";
import {safeActionDeskPlan} from "./action-desk";
import {
  validateProjectPackage as validateEnvelope,
  serializeProjectPackage as serializeEnvelope,
  restoreProjectPackageSafely as restoreEnvelope,
  type ProjectPackage, type ProjectRestoreSnapshot,
} from "./project-package";

/** Application boundary: envelope checks plus the supported section validators.
 * Preserve source records exactly; repairs belong in their owning editor.
 * This does not claim semantic validation of every planning section.
 */
export function validateProjectPackage(value:unknown):ReturnType<typeof validateEnvelope>{
  const result=validateEnvelope(value);
  if(!result.ok)return result;
  const {sections}=result.data,errors:string[]=[];
  if(Object.hasOwn(sections,"brief")&&!parseProjectDraft(JSON.stringify(sections.brief)))
    errors.push("The project brief contains unsupported fields, an unreadable version or too much saved text. Repair it before importing. Your saved project has not changed.");
  if(Object.hasOwn(sections,"projectActionPlan")&&!safeActionDeskPlan(sections.projectActionPlan))
    errors.push("The action plan has unsupported fields, dates or a newer version. Your saved project is unchanged.");
  if(Object.hasOwn(sections,"cadAuthoring")){
    const cad=sections.cadAuthoring;
    if(!cad||typeof cad!=="object"||!("transaction" in cad)||cad.transaction!==null)
      errors.push("The CAD section is not a committed model with complete history. Commit or cancel any pending revision in the floor-plan editor, then export a new project package. Standalone model files must be imported through the floor-plan editor.");
    else{
      const checked=readCadRecord(JSON.stringify(cad));
      if(checked.kind==="legacy")errors.push("The CAD section uses an older starter layout that needs explicit repair. Review and repair it in the floor-plan editor before exporting a new project package. No project sections were changed.");
      else if(checked.kind!=="ready")errors.push("The CAD model or its undo/redo history failed geometry validation. Review it in the floor-plan editor, or download original saved records for recovery. No project sections were changed.");
    }
  }
  return errors.length?{ok:false,errors}:result;
}

export function serializeProjectPackage(data:ProjectPackage):string{
  const checked=validateProjectPackage(data);
  if(!checked.ok)throw new Error(checked.errors.join(" "));
  return serializeEnvelope(checked.data);
}

export function restoreProjectPackageSafely(data:ProjectPackage,storage:Pick<Storage,"getItem"|"setItem"|"removeItem">,expected?:ProjectRestoreSnapshot){
  // Recheck at commit as well as preview. No storage reads or writes on failure.
  const checked=validateProjectPackage(data);
  if(!checked.ok)throw new Error(checked.errors.join(" "));
  return restoreEnvelope(checked.data,storage,expected);
}
