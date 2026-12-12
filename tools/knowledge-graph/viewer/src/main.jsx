import React,{useEffect,useMemo,useState} from "react";
import {createRoot} from "react-dom/client";
import "./styles.css";

const DIMENSIONS=["structural","functional","operational","evidence"];
const COLORS={structural:"#2852A3",functional:"#6B4CC5",operational:"#147D73",evidence:"#9A641A"};
const label=(value)=>String(value??"—");
function shortestPath(graph,from,to){
 if(!from||!to)return null;const queue=[[from]],seen=new Set([from]);
 while(queue.length){const route=queue.shift(),last=route[route.length-1];if(last===to)return route;
  for(const edge of graph.edges||[])if(edge.from===last&&!seen.has(edge.to)){seen.add(edge.to);queue.push([...route,edge.to]);}}
 return null;
}
function App(){
 const [graph,setGraph]=useState(null),[diff,setDiff]=useState(null),[impact,setImpact]=useState(null),[error,setError]=useState("");
 const [search,setSearch]=useState(""),[dimension,setDimension]=useState("all"),[type,setType]=useState("all");
 const [selected,setSelected]=useState(""),[tab,setTab]=useState("graph"),[target,setTarget]=useState(""),[pathResult,setPathResult]=useState(null);
 const [zoom,setZoom]=useState(1),[pan,setPan]=useState({x:0,y:0}),[drag,setDrag]=useState(null);
 useEffect(()=>{
  Promise.all([fetch("/data/graph.json"),fetch("/data/diff.json").catch(()=>null),fetch("/data/impact.json").catch(()=>null)])
   .then(async([g,d,i])=>{
    if(!g.ok)throw new Error("No se pudo recuperar el snapshot del KGE.");
    const data=await g.json();setGraph(data);setSelected(data.nodes?.[0]?.id||"");
    if(d?.ok)setDiff(await d.json());if(i?.ok)setImpact(await i.json());
   }).catch(e=>setError(e.message||String(e)));
 },[]);
 const types=useMemo(()=>[...new Set((graph?.nodes||[]).map(n=>n.type))].sort(),[graph]);
 const filtered=useMemo(()=>{
  if(!graph)return [];
  const q=search.trim().toLowerCase();
  return graph.nodes.filter(n=>(dimension==="all"||n.dimension===dimension)&&(type==="all"||n.type===type)&&(!q||[n.id,n.name,n.description,n.path].some(v=>String(v||"").toLowerCase().includes(q))));
 },[graph,search,dimension,type]);
 const rendered=filtered.slice(0,420),renderedIds=new Set(rendered.map(n=>n.id));
 const positions=useMemo(()=>{
  const map=new Map(),groups=new Map();
  for(const n of rendered){const key=n.dimension;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(n);}
  const columns=DIMENSIONS.map((d,index)=>({d,index,nodes:(groups.get(d)||[]).sort((a,b)=>a.type.localeCompare(b.type)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id))}));
  for(const col of columns)col.nodes.forEach((node,index)=>map.set(node.id,{x:150+col.index*310+(index%2)*16,y:90+Math.floor(index/2)*92}));
  return map;
 },[rendered]);
 const height=Math.max(680,...DIMENSIONS.map(d=>Math.ceil((rendered.filter(n=>n.dimension===d).length)/2)*92+180));
 const active=graph?.nodes.find(n=>n.id===selected)||null;
 const incoming=graph?.edges.filter(e=>e.to===selected)||[],outgoing=graph?.edges.filter(e=>e.from===selected)||[];
 const validatingTests=(graph?.edges||[]).filter(e=>e.type==="validates"&&e.to===selected).map(e=>graph.nodes.find(n=>n.id===e.from)).filter(Boolean);
 const evidenceLinks=[...incoming,...outgoing].filter(e=>e.type==="evidenced_by"||e.type==="validates").map(e=>({edge:e,node:graph.nodes.find(n=>n.id===(e.from===selected?e.to:e.from))})).filter(x=>x.node);
 const edgeCount=(graph?.edges||[]).length;
 const countByDimension=Object.fromEntries(DIMENSIONS.map(d=>[d,graph?.nodes.filter(n=>n.dimension===d).length||0]));
 const pick=(id)=>{setSelected(id);setTab("graph");};
 const focusPath=()=>{setPathResult(shortestPath(graph,selected,target));setTab("path");};
 const zoomBy=(delta)=>setZoom(v=>Math.max(.55,Math.min(1.8,Number((v+delta).toFixed(2)))));
 if(error)return <main className="loading"><h1>Graph Explorer</h1><p role="alert">{error}</p></main>;
 if(!graph)return <main className="loading"><span className="eyebrow">KGE · LOCAL DEVELOPER TOOL</span><h1>Preparando el grafo…</h1><p>Recuperando snapshot JSON y procedencia.</p></main>;
 return <main className="shell">
  <header className="topbar">
   <div><span className="eyebrow">ENGINEERING KNOWLEDGE SYSTEM</span><h1>Graph Explorer</h1><p>Exploración local de arquitectura, operaciones y evidencia.</p></div>
   <div className="snapshot"><span>PROJECT</span><strong>{graph.project}</strong><span>COMMIT</span><code>{graph.meta?.sha||"fixture"}</code><span>RUN · ATTEMPT</span><strong>{label(graph.meta?.runId)} · {label(graph.meta?.runAttempt)}</strong></div>
  </header>
  <section className="metric-row" aria-label="Resumen de snapshot">
   <div><strong>{graph.nodes.length.toLocaleString("en-US")}</strong><span>NODOS</span></div>
   <div><strong>{edgeCount.toLocaleString("en-US")}</strong><span>RELACIONES</span></div>
   {DIMENSIONS.map(d=><div key={d} style={{"--tone":COLORS[d]}}><strong>{countByDimension[d]}</strong><span>{d.toUpperCase()}</span></div>)}
  </section>
  <section className="workspace">
   <aside className="filters">
    <div className="section-head"><span className="eyebrow">EXPLORATION</span><h2>Explorar</h2></div>
    <label htmlFor="graph-search">Buscar por nombre, ID o ruta</label>
    <input id="graph-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ej. approval-gate, App.jsx…"/>
    <label htmlFor="dimension-filter">Dimensión</label>
    <select id="dimension-filter" value={dimension} onChange={e=>setDimension(e.target.value)}><option value="all">Todas las dimensiones</option>{DIMENSIONS.map(d=><option key={d} value={d}>{d}</option>)}</select>
    <label htmlFor="type-filter">Tipo de nodo</label>
    <select id="type-filter" value={type} onChange={e=>setType(e.target.value)}><option value="all">Todos los tipos</option>{types.map(t=><option key={t} value={t}>{t}</option>)}</select>
    <div className="legend"><h3>Capas</h3>{DIMENSIONS.map(d=><div key={d}><i style={{background:COLORS[d]}}/>{d}</div>)}</div>
    <div className="section-head lower"><span className="eyebrow">RESULTS</span><h2>Nodos <small>{filtered.length.toLocaleString("en-US")}</small></h2></div>
    <div className="node-list" aria-label="Alternativa textual del grafo">
     {filtered.slice(0,120).map(n=><button key={n.id} className={selected===n.id?"node-row selected": "node-row"} onClick={()=>pick(n.id)}><i style={{background:COLORS[n.dimension]}}/><span>{n.name}</span><small>{n.type}</small></button>)}
     {filtered.length>120&&<p className="muted">Mostrando 120 de {filtered.length}; refina la búsqueda para recorrer el resto.</p>}
     {!filtered.length&&<p className="muted">No hay nodos con estos filtros.</p>}
    </div>
   </aside>
   <section className="graph-column">
    <div className="canvas-head">
     <div><span className="eyebrow">GRAPH CANVAS</span><h2>Arquitectura y relaciones</h2><p>Selección disponible también en la lista accesible.</p></div>
     <div className="canvas-actions"><button onClick={()=>zoomBy(-.15)} aria-label="Alejar">−</button><output aria-label="Zoom">{Math.round(zoom*100)}%</output><button onClick={()=>zoomBy(.15)} aria-label="Acercar">+</button><button onClick={()=>{setZoom(1);setPan({x:0,y:0});}} aria-label="Restablecer vista">Reset</button></div>
    </div>
    <div className="canvas" onPointerMove={e=>{if(drag)setPan(p=>({x:p.x+e.movementX,y:p.y+e.movementY}));}} onPointerUp={()=>setDrag(null)} onPointerLeave={()=>setDrag(null)}>
     <svg viewBox={"0 0 1320 "+height} role="img" aria-label="Grafo dirigido del proyecto; selecciona nodos para ver detalles" onPointerDown={e=>{if(e.target===e.currentTarget)setDrag({x:e.clientX,y:e.clientY});}}>
      <defs><marker id="edge-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#9BAEC8"/></marker></defs><g transform={"translate("+pan.x+" "+pan.y+") scale("+zoom+")"}>
       {(graph.edges||[]).filter(e=>renderedIds.has(e.from)&&renderedIds.has(e.to)).slice(0,650).map(e=>{
        const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b)return null;
        return <line key={e.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} markerEnd={e.direction==="directed"?"url(#edge-arrow)":undefined} className={pathResult?.includes(e.from)&&pathResult?.includes(e.to)?"edge highlighted":"edge"} aria-hidden="true"/>;
       })}
       {rendered.map(n=>{
        const p=positions.get(n.id);return <g key={n.id} role="button" tabIndex="0" aria-label={n.name+" · "+n.type} aria-pressed={selected===n.id} className={selected===n.id?"graph-node active":"graph-node"} transform={"translate("+p.x+" "+p.y+")"} onClick={()=>pick(n.id)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pick(n.id);}}}>
         <circle r={selected===n.id?13:9} fill={COLORS[n.dimension]} />
         <text x="18" y="4">{n.name.length>30?n.name.slice(0,28)+"…":n.name}</text>
        </g>;
       })}
      </g>
     </svg>
     {filtered.length>rendered.length&&<div className="canvas-note">Canvas limitado a {rendered.length} nodos para mantener la respuesta fluida; la búsqueda y la lista consultan {filtered.length}.</div>}
    </div>
    <div className="tabs" role="tablist" aria-label="Paneles de análisis">
     <button role="tab" aria-selected={tab==="graph"} onClick={()=>setTab("graph")}>Nodo</button>
     <button role="tab" aria-selected={tab==="path"} onClick={()=>setTab("path")}>Ruta</button>
     <button role="tab" aria-selected={tab==="impact"} onClick={()=>setTab("impact")}>Impacto</button>
     <button role="tab" aria-selected={tab==="diff"} onClick={()=>setTab("diff")}>Diff / historial</button>
    </div>
    {tab==="graph"&&<section className="detail-panel" aria-live="polite">
     {active?<><div className="detail-head"><div><span className="eyebrow">SELECTED NODE</span><h2>{active.name}</h2></div><span className="type-pill">{active.type}</span></div>
      <code className="node-id">{active.id}</code><p>{active.description||"Sin descripción disponible en la fuente."}</p>
      <div className="detail-grid"><div><span>Estado epistémico</span><strong>{active.provenance?.state||"—"}</strong></div><div><span>Dimensión</span><strong>{active.dimension}</strong></div><div><span>Ruta</span><strong>{active.path||"—"}</strong></div><div><span>Commit</span><strong>{graph.meta?.sha||"—"}</strong></div></div>
      <div className="detail-columns"><div><h3>Dependencias / salidas ({outgoing.length})</h3>{outgoing.slice(0,30).map(e=><button key={e.id} className="relation-row" onClick={()=>pick(e.to)}><span>{e.type}</span><strong>{graph.nodes.find(n=>n.id===e.to)?.name||e.to}</strong></button>)}</div><div><h3>Referencias entrantes ({incoming.length})</h3>{incoming.slice(0,30).map(e=><button key={e.id} className="relation-row" onClick={()=>pick(e.from)}><span>{e.type}</span><strong>{graph.nodes.find(n=>n.id===e.from)?.name||e.from}</strong></button>)}</div></div>
      {active.provenance?.source&&<div className="source-meta"><h3>Procedencia</h3><code>{active.provenance.source.path||"—"}{active.provenance.source.lineStart?" · L"+active.provenance.source.lineStart:""}</code><p>Adaptador: {active.provenance.source.adapter||"—"} · Regla: {active.provenance.source.rule||"—"}</p>{active.provenance.source.sha256&&<p>SHA-256 de fuente: <code>{active.provenance.source.sha256}</code></p>}</div>}
      <div className="source-meta"><h3>Pruebas relacionadas ({validatingTests.length})</h3>{validatingTests.length?validatingTests.map(n=><div key={n.id}><code>{n.id}</code><p>{n.name} · {n.provenance?.state||"—"}</p></div>):<p className="muted">No hay relación de validación demostrada para este nodo.</p>}</div>
      <div className="source-meta"><h3>Evidencias relacionadas ({evidenceLinks.length})</h3>{evidenceLinks.length?evidenceLinks.map(x=><div key={x.edge.id}><code>{x.node.id}</code><p>{x.node.name} · {x.edge.type} · {x.edge.state}</p></div>):<p className="muted">No hay una evidencia vinculada a este nodo.</p>}</div>
      {Object.keys(active.metadata||{}).length>0&&<details className="source-meta"><summary>Metadatos disponibles</summary><pre>{JSON.stringify(active.metadata,null,2)}</pre></details>}
     </>:<p className="muted">Selecciona un nodo del canvas o de la lista.</p>}
    </section>}
    {tab==="path"&&<section className="detail-panel"><h2>Ruta entre nodos</h2><label htmlFor="path-target">Destino</label><select id="path-target" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Selecciona destino</option>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.name} · {n.type}</option>)}</select><button className="primary" onClick={focusPath} disabled={!selected||!target}>Calcular ruta más corta</button>{pathResult&&<p aria-live="polite">{pathResult.map(id=>graph.nodes.find(n=>n.id===id)?.name||id).join(" → ")}</p>}{pathResult===null&&target&&<p className="muted">Calcula para ver si existe una ruta dirigida.</p>}</section>}
    {tab==="impact"&&<section className="detail-panel"><h2>Análisis de impacto</h2><p className="muted">Resumen precomputado del snapshot. KGE propone pruebas; no altera requisitos obligatorios.</p>{impact?.affected?.length?<ul>{impact.affected.slice(0,80).map(item=><li key={item.id}><strong>{item.node?.name||item.id}</strong> · {item.classification} · {item.reason}</li>)}</ul>:<p>No hay un diff previo con impactos para este snapshot.</p>}<p>Tests obligatorios identificados: {impact?.mandatoryTests?.length||0}</p></section>}
    {tab==="diff"&&<section className="detail-panel"><h2>Evolución y snapshot</h2><p>Digest canónico: <code>{graph.digest||"no disponible"}</code></p><p>SHA: <code>{graph.meta?.sha||"no disponible"}</code></p><p>Run: {label(graph.meta?.runId)} · Attempt: {label(graph.meta?.runAttempt)}</p>{diff?<><h3>Nodos · +{diff.nodes?.added?.length||0} / −{diff.nodes?.removed?.length||0} / ~{diff.nodes?.modified?.length||0}</h3><h3>Relaciones · +{diff.edges?.added?.length||0} / −{diff.edges?.removed?.length||0} / ~{diff.edges?.modified?.length||0}</h3></>:<p>Primer snapshot: no hay versión anterior asociada.</p>}</section>}
   </section>
  </section>
  <footer><span>KGE {graph.engineVersion} · Schema {graph.schemaVersion}</span><span>Datos locales · No es una interfaz pública de P.P.S.</span></footer>
 </main>;
}
createRoot(document.getElementById("root")).render(<App/>);
