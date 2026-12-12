"use client";
import { useEffect, useRef, useState } from "react";
import { CAD_AUTHORING_KEY, type CadDocument } from "@/lib/cad-authoring-core";
import { readCadRecord } from "@/lib/cad-local-recovery";
import "./cad-three-preview.css";

export function CadThreePreview() {
  const ref = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<CadDocument | null>(null);
  const [message, setMessage] = useState("Preparing model view…");
  const [retry, setRetry] = useState(0);
  const [view,setView]=useState("perspective"),[phase,setPhase]=useState<"all"|"existing"|"new"|"temporary"|"demolish">("all"),[wireframe,setWireframe]=useState(false),[showOpenings,setShowOpenings]=useState(true),[grid,setGrid]=useState(false),[selectedId,setSelectedId]=useState("");
  useEffect(() => {
    let previous: string | null | undefined;
    const read = () => {
      try {
        const raw = localStorage.getItem(CAD_AUTHORING_KEY);
        if (raw === previous) return;
        previous = raw;
        const result = readCadRecord(raw);
        setDoc(result.kind === "ready" ? result.state.document : null);
      } catch { setDoc(null); }
    };
    const changed = (event: StorageEvent) => { if (event.key === CAD_AUTHORING_KEY || event.key === null) read(); };
    read();
    addEventListener("mosque-build:project-change", read);
    addEventListener("storage", changed);
    return () => { removeEventListener("mosque-build:project-change", read); removeEventListener("storage", changed); };
  }, []);
  useEffect(() => {
    const container = ref.current;
    if (!container || !doc?.walls.length) {
      setMessage("Commit a valid plan to view it in three dimensions.");
      return;
    }
    let stopped = false;
    const cleanups: Array<() => void> = [];
    const dispose = () => { while (cleanups.length) { try { cleanups.pop()!(); } catch { /* Continue releasing remaining graphics resources. */ } } };
    setMessage("Preparing model view…");
    void (async () => {
      try {
        const [THREE, { OrbitControls }, { buildCadThreeGroup, disposeCadThreeGroup }] = await Promise.all([
          import("three"), import("three/examples/jsm/controls/OrbitControls.js"), import("@/lib/cad-three-adapter"),
        ]);
        if (stopped) return;
        const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .1, 20000);
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        cleanups.push(() => { renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); });
        const controls = new OrbitControls(camera, renderer.domElement);
        cleanups.push(() => controls.dispose());
        const group = buildCadThreeGroup(doc,{phase,wireframe,showOpenings,selectedId});
        cleanups.push(() => disposeCadThreeGroup(group));
        if(!group.children.length){setMessage("No geometry matches this phase. Choose All phases to return to the full model.");dispose();return;}
        const bounds = new THREE.Box3().setFromObject(group), center = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const radius = Math.max(size.x, size.y, size.z, 2);
        scene.background = new THREE.Color(0xf4f0e4);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x355048, 2), group);
        if(grid){const helper=new THREE.GridHelper(Math.max(10,Math.ceil(radius*1.5)),20,0x72897a,0xc4cec6);helper.position.set(center.x,doc.level.elevationM-.01,center.z);scene.add(helper);cleanups.push(()=>{helper.geometry.dispose();for(const material of(Array.isArray(helper.material)?helper.material:[helper.material]))material.dispose();});}
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        container.replaceChildren(renderer.domElement);
        renderer.domElement.tabIndex = 0;
        renderer.domElement.setAttribute("aria-label", `Interactive conceptual CAD model revision ${doc.revision}. Use arrow keys to pan.`);
        controls.listenToKeyEvents(renderer.domElement);
        controls.target.copy(center);
        const render = () => { if (!stopped && !document.hidden) renderer.render(scene, camera); };
        let fitted = false;
        const resize = () => {
          const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          const distance = radius * 1.8 / Math.min(camera.aspect, 1);
          if (!fitted) {
            const directions:Record<string,[number,number,number]>={perspective:[1,.75,1],front:[0,0,1],back:[0,0,-1],left:[-1,0,0],right:[1,0,0],top:[0,1,0]};
            const direction=directions[view]??directions.perspective;
            camera.up.set(0,view==="top"?0:1,view==="top"?-1:0);
            camera.position.copy(center).add(new THREE.Vector3(...direction).normalize().multiplyScalar(distance));
            fitted = true;
          }
          camera.updateProjectionMatrix();
          controls.update();
          render();
        };
        const lost = (event: Event) => { event.preventDefault(); setMessage("The model view paused because graphics became unavailable. Retry, or use the floor plan and schedules."); };
        const observer = new ResizeObserver(resize);
        cleanups.push(() => {
          observer.disconnect(); controls.removeEventListener("change", render);
          document.removeEventListener("visibilitychange", render);
          renderer.domElement.removeEventListener("webglcontextlost", lost);
        });
        controls.addEventListener("change", render);
        document.addEventListener("visibilitychange", render);
        renderer.domElement.addEventListener("webglcontextlost", lost);
        observer.observe(container); resize();
        setMessage(`Showing saved revision ${doc.revision}. Drag to orbit; use arrow keys to pan.`);
      } catch {
        dispose();
        if (!stopped) setMessage("The 3D view is unavailable. Your model is safe; use the floor plan and schedules, or retry.");
      }
    })();
    return () => { stopped = true; dispose(); };
  }, [doc, retry,view,phase,wireframe,showOpenings,grid,selectedId]);
  return <section className="cadThree" aria-labelledby="cad-three-title"><header><h3 id="cad-three-title">Committed three-dimensional model</h3><p role="status" aria-live="polite">{message}</p>{doc && doc.walls.length > 0 && <button type="button" onClick={() => setRetry(value => value + 1)}>Reset / retry model view</button>}</header>
  <div className="cadThreeControls"><label>Model camera<select value={view} onChange={e=>setView(e.target.value)}>{["perspective","top","front","back","left","right"].map(value=><option value={value} key={value}>{value}</option>)}</select></label><label>Model phase<select value={phase} onChange={e=>setPhase(e.target.value as typeof phase)}>{["all","existing","new","temporary","demolish"].map(value=><option key={value} value={value}>{value==="all"?"All phases":value}</option>)}</select></label><label>Highlight element<select value={doc&&[...doc.walls,...doc.openings].some(e=>e.id===selectedId)?selectedId:""} onChange={e=>setSelectedId(e.target.value)}><option value="">No highlight</option>{doc&&[...doc.walls,...doc.openings].map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label><input type="checkbox" checked={wireframe} onChange={e=>setWireframe(e.target.checked)}/>Wireframe</label><label><input type="checkbox" checked={showOpenings} onChange={e=>setShowOpenings(e.target.checked)}/>Opening markers</label><label><input type="checkbox" checked={grid} onChange={e=>setGrid(e.target.checked)}/>Reference grid</label><button disabled={!doc||![...doc.walls,...doc.openings].some(item=>item.id===selectedId)} onClick={()=>{dispatchEvent(new CustomEvent("mosque-build:cad-edit-element",{detail:{id:selectedId}}));document.getElementById("cad-title")?.scrollIntoView({block:"start"});}}>Edit highlighted element</button></div>
  <div className="cadThreeCanvas" ref={ref}/><footer>Wall panels show conceptual opening cutouts. Door, window and passage markers are placement proxies. Joints, frames, lintels and finishes are excluded; no structural, code or fabrication approval is implied. Camera directions follow model axes, not surveyed compass bearings. The reference grid is not a slab.</footer></section>;
}
