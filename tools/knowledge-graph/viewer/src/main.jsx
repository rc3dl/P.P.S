import React,{useEffect,useMemo,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import "./styles.css";

const DIMENSIONS=["structural","functional","operational","evidence"];
const COLORS={structural:"#2852A3",functional:"#6B4CC5",operational:"#147D73",evidence:"#9A641A"};
const IMPACT_RELATIONS=new Set(["depends_on","imports","calls","uses","requires","implements","validates","executes","produces","consumes"]);
const PAGE_SIZE=80,CANVAS_LIMIT=420,EDGE_LIMIT=650;
const label=value=>String(value??"—");
const hashEdge=value=>{let result=2166136261;for(let i=0;i<String(value).length;i++){result^=String(value).charCodeAt(i);result=Math.imul(result,16777619);}return result>>>0;};

function indexGraph(raw) {
  const nodes=[],nodeById=new Map(),duplicateNodeIds=new Set();
  for(const node of Array.isArray(raw?.nodes)?raw.nodes:[]) {
    if(!node||typeof node.id!=="string"||!node.id)continue;
    if(nodeById.has(node.id)){duplicateNodeIds.add(node.id);continue;}
    nodes.push(node);nodeById.set(node.id,node);
  }
  const edges=[],edgeById=new Map(),duplicateEdgeIds=new Set(),invalidEdgeIds=[];
  const outgoing=new Map(),incoming=new Map(),impactAdjacency=new Map();
  const addImpactNeighbour=(from,to,reason)=>{
    if(!impactAdjacency.has(from))impactAdjacency.set(from,[]);
    impactAdjacency.get(from).push({id:to,reason});
  };
  for(const edge of Array.isArray(raw?.edges)?raw.edges:[]) {
    if(!edge||typeof edge.id!=="string"||!edge.id||!nodeById.has(edge.from)||!nodeById.has(edge.to)) {
      invalidEdgeIds.push(edge?.id||"(missing id)");continue;
    }
    if(edgeById.has(edge.id)){duplicateEdgeIds.add(edge.id);continue;}
    edges.push(edge);edgeById.set(edge.id,edge);
    if(!outgoing.has(edge.from))outgoing.set(edge.from,[]);
    if(!incoming.has(edge.to))incoming.set(edge.to,[]);
    outgoing.get(edge.from).push(edge);incoming.get(edge.to).push(edge);
    if(IMPACT_RELATIONS.has(edge.type)){
      addImpactNeighbour(edge.from,edge.to,"downstream via "+edge.type);
      addImpactNeighbour(edge.to,edge.from,"upstream via "+edge.type);
    }
  }
  return {nodes,edges,nodeById,edgeById,outgoing,incoming,impactAdjacency,integrity:{
    duplicateNodeIds:[...duplicateNodeIds],duplicateEdgeIds:[...duplicateEdgeIds],invalidEdgeIds
  }};
}

function shortestPath(index,from,to) {
  if(!index.nodeById.has(from)||!index.nodeById.has(to))return null;
  if(from===to)return [from];
  const parent=new Map([[from,null]]),queue=[from];
  for(let cursor=0;cursor<queue.length;cursor++) {
    const current=queue[cursor];
    for(const edge of index.outgoing.get(current)||[]) {
      if(parent.has(edge.to))continue;
      parent.set(edge.to,current);
      if(edge.to===to) {
        const route=[to];let previous=current;
        while(previous!==null){route.push(previous);previous=parent.get(previous);}
        return route.reverse();
      }
      queue.push(edge.to);
    }
  }
  return null;
}

function impactForNode(index,selectedId) {
  if(!selectedId||!index.nodeById.has(selectedId))return null;
  const adjacent=index.impactAdjacency;
  const visited=new Map([[selectedId,{id:selectedId,depth:0,reason:"selected"}]]),queue=[selectedId];
  for(let cursor=0;cursor<queue.length;cursor++) {
    const current=queue[cursor],depth=visited.get(current).depth;
    for(const next of adjacent.get(current)||[]) {
      if(visited.has(next.id))continue;
      visited.set(next.id,{id:next.id,depth:depth+1,reason:next.reason});queue.push(next.id);
    }
  }
  return [...visited.values()].map(item=>({...item,node:index.nodeById.get(item.id),classification:item.depth===0?"direct":"indirect"}))
    .sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id));
}

function App() {
  const [rawGraph,setRawGraph]=useState(null),[diff,setDiff]=useState(null),[snapshotImpact,setSnapshotImpact]=useState(null),[error,setError]=useState("");
  const [search,setSearch]=useState(""),[dimension,setDimension]=useState("all"),[type,setType]=useState("all");
  const [selected,setSelected]=useState(""),[tab,setTab]=useState("graph"),[listPage,setListPage]=useState(0);
  const [target,setTarget]=useState(""),[targetQuery,setTargetQuery]=useState(""),[pathResult,setPathResult]=useState(null),[pathAttempted,setPathAttempted]=useState(false);
  const [diffVisible,setDiffVisible]=useState(40),[zoom,setZoom]=useState(1),[pan,setPan]=useState({x:0,y:0}),[drag,setDrag]=useState(null);
  const tabRefs=useRef({});
  const [executionRequests,setExecutionRequests]=useState("[]"),[executionPlan,setExecutionPlan]=useState(null);
  const [executionResult,setExecutionResult]=useState(null),[executionError,setExecutionError]=useState(""),[executionBusy,setExecutionBusy]=useState(false);

  useEffect(()=>{
    let cancelled=false;
    Promise.all([fetch("/data/graph.json"),fetch("/data/diff.json").catch(()=>null),fetch("/data/impact.json").catch(()=>null)])
      .then(async([graphResponse,diffResponse,impactResponse])=>{
        if(!graphResponse?.ok)throw new Error("No se pudo recuperar el snapshot del KGE.");
        const data=await graphResponse.json();
        const diffData=diffResponse?.ok?await diffResponse.json():null;
        const impactData=impactResponse?.ok?await impactResponse.json():null;
        if(cancelled)return;
        setRawGraph(data);
        setSelected(Array.isArray(data.nodes)?data.nodes.find(node=>typeof node?.id==="string")?.id||"":"");
        setDiff(diffData);setSnapshotImpact(impactData);
      }).catch(reason=>{if(!cancelled)setError(reason?.message||String(reason));});
    return ()=>{cancelled=true;};
  },[]);

  const index=useMemo(()=>indexGraph(rawGraph||{}),[rawGraph]);
  const nodes=index.nodes,edges=index.edges,active=index.nodeById.get(selected)||null;
  const types=useMemo(()=>[...new Set(nodes.map(node=>node.type).filter(Boolean))].sort(),[nodes]);
  const filtered=useMemo(()=>{
    const q=search.trim().toLowerCase();
    return nodes.filter(node=>(dimension==="all"||node.dimension===dimension)&&(type==="all"||node.type===type)&&
      (!q||[node.id,node.name,node.description,node.path].some(value=>String(value||"").toLowerCase().includes(q))));
  },[nodes,search,dimension,type]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),safePage=Math.min(listPage,pageCount-1);
  const pageItems=filtered.slice(safePage*PAGE_SIZE,(safePage+1)*PAGE_SIZE);
  const firstCanvasNodes=filtered.slice(0,CANVAS_LIMIT);
  const rendered=firstCanvasNodes.some(node=>node.id===selected)||!active?firstCanvasNodes:[...firstCanvasNodes.slice(0,CANVAS_LIMIT-1),active];
  const renderedIds=useMemo(()=>new Set(rendered.map(node=>node.id)),[rendered]);
  const renderedEdges=useMemo(()=>edges.filter(edge=>renderedIds.has(edge.from)&&renderedIds.has(edge.to)).slice(0,EDGE_LIMIT),[edges,renderedIds]);
  const canvasHeight=Math.max(760,Math.ceil(Math.sqrt(rendered.length||1))*48+180);
  const positions=useMemo(()=>{
    const count=rendered.length,map=new Map();
    if(!count)return map;
    const width=1320,height=canvasHeight;
    const anchors={
      structural:{x:width*.27,y:height*.28},
      functional:{x:width*.73,y:height*.28},
      operational:{x:width*.27,y:height*.72},
      evidence:{x:width*.73,y:height*.72}
    };
    const hash=value=>{let result=2166136261;for(let i=0;i<String(value).length;i++){result^=String(value).charCodeAt(i);result=Math.imul(result,16777619);}return result>>>0;};
    const points=rendered.map((node,index)=>{
      const anchor=anchors[node.dimension]||anchors.structural;
      const seed=hash(node.id),angle=(seed%100000)/100000*Math.PI*2+index*2.399963;
      const radius=24+Math.sqrt(index%Math.max(1,Math.ceil(count/4)))*19;
      return {node,x:anchor.x+Math.cos(angle)*radius,y:anchor.y+Math.sin(angle)*radius,anchor};
    });
    const indexById=new Map(points.map((point,index)=>[point.node.id,index]));
    const links=renderedEdges.map(edge=>({from:indexById.get(edge.from),to:indexById.get(edge.to)})).filter(link=>link.from!==undefined&&link.to!==undefined&&link.from!==link.to);
    const iterations=count>300?58:76;
    for(let step=0;step<iterations;step++){
      const fx=new Float64Array(count),fy=new Float64Array(count),cooling=1-step/iterations;
      for(let i=0;i<count;i++){
        const a=points[i];
        for(let j=i+1;j<count;j++){
          const b=points[j],dx=a.x-b.x,dy=a.y-b.y;
          const distance=Math.max(1,Math.hypot(dx,dy)),minimum=76;
          const force=(distance<minimum?1550:680)/(distance*distance);
          const vx=dx/distance*force,vy=dy/distance*force;
          fx[i]+=vx;fy[i]+=vy;fx[j]-=vx;fy[j]-=vy;
        }
        const dx=a.anchor.x-a.x,dy=a.anchor.y-a.y;
        fx[i]+=dx*.012;fy[i]+=dy*.012;
      }
      for(const link of links){
        const a=points[link.from],b=points[link.to],dx=b.x-a.x,dy=b.y-a.y;
        const distance=Math.max(1,Math.hypot(dx,dy)),force=(distance-112)*.008;
        const vx=dx/distance*force,vy=dy/distance*force;
        fx[link.from]+=vx;fy[link.from]+=vy;fx[link.to]-=vx;fy[link.to]-=vy;
      }
      for(let i=0;i<count;i++){
        const point=points[i];
        point.x=Math.max(48,Math.min(width-48,point.x+Math.max(-8,Math.min(8,fx[i]*cooling))));
        point.y=Math.max(48,Math.min(height-48,point.y+Math.max(-8,Math.min(8,fy[i]*cooling))));
      }
    }
    for(const point of points)map.set(point.node.id,{x:point.x,y:point.y});
    return map;
  },[rendered,renderedEdges,canvasHeight]);
  const countByDimension=Object.fromEntries(DIMENSIONS.map(d=>[d,nodes.filter(node=>node.dimension===d).length]));
  const incoming=index.incoming.get(selected)||[],outgoing=index.outgoing.get(selected)||[];
  const validatingTests=incoming.filter(edge=>edge.type==="validates"&&edge.state==="verified").map(edge=>index.nodeById.get(edge.from)).filter(Boolean);
  const evidenceLinks=[...incoming,...outgoing].filter(edge=>["evidenced_by","validates"].includes(edge.type))
    .map(edge=>({edge,node:index.nodeById.get(edge.from===selected?edge.to:edge.from)})).filter(item=>item.node);
  const selectedImpact=useMemo(()=>impactForNode(index,selected),[index,selected]);
  const focusableCanvasId=rendered.some(node=>node.id===selected)?selected:rendered[0]?.id||"";
  const targetMatches=useMemo(()=>{
    const q=targetQuery.trim().toLowerCase();if(!q)return [];
    return nodes.filter(node=>node.id.toLowerCase().includes(q)||String(node.name||"").toLowerCase().includes(q)||String(node.path||"").toLowerCase().includes(q)).slice(0,12);
  },[nodes,targetQuery]);
  const nodeChanges=[
    ...(Array.isArray(diff?.nodes?.added)?diff.nodes.added.map(id=>({kind:"added",id})):[]),
    ...(Array.isArray(diff?.nodes?.modified)?diff.nodes.modified.map(item=>({kind:"modified",id:item.id,before:item.before,after:item.after})):[]),
    ...(Array.isArray(diff?.nodes?.removed)?diff.nodes.removed.map(id=>({kind:"removed",id})):[])
  ];
  const edgeChanges=[
    ...(Array.isArray(diff?.edges?.added)?diff.edges.added.map(id=>({kind:"added",id})):[]),
    ...(Array.isArray(diff?.edges?.modified)?diff.edges.modified.map(item=>({kind:"modified",id:item.id,before:item.before,after:item.after})):[]),
    ...(Array.isArray(diff?.edges?.removed)?diff.edges.removed.map(id=>({kind:"removed",id})):[])
  ];
  const integrityCount=index.integrity.duplicateNodeIds.length+index.integrity.duplicateEdgeIds.length+index.integrity.invalidEdgeIds.length;

  const pick=id=>{
    const pageIndex=filtered.findIndex(node=>node.id===id);
    if(pageIndex<0){setSearch("");setDimension("all");setType("all");setListPage(0);}
    else setListPage(Math.floor(pageIndex/PAGE_SIZE));
    setSelected(id);setTab("graph");
  };
  const chooseTarget=node=>{setTarget(node.id);setTargetQuery(node.name+" · "+node.type);setPathResult(null);setPathAttempted(false);};
  const focusPath=()=>{setPathResult(shortestPath(index,selected,target));setPathAttempted(true);setTab("path");};
  const zoomBy=delta=>setZoom(value=>Math.max(.55,Math.min(1.8,Number((value+delta).toFixed(2)))));
  const handleTabKey=(event,current)=>{
    const order=["graph","path","impact","diff","execution"];let next=null;
    if(event.key==="ArrowRight")next=order[(order.indexOf(current)+1)%order.length];
    if(event.key==="ArrowLeft")next=order[(order.indexOf(current)-1+order.length)%order.length];
    if(event.key==="Home")next=order[0];if(event.key==="End")next=order.at(-1);
    if(!next)return;event.preventDefault();setTab(next);tabRefs.current[next]?.focus();
  };
  const handleGraphNodeKey=(event,nodeId)=>{
    const currentIndex=rendered.findIndex(node=>node.id===nodeId);let nextIndex=null;
    if(event.key==="ArrowRight"||event.key==="ArrowDown")nextIndex=Math.min(rendered.length-1,currentIndex+1);
    if(event.key==="ArrowLeft"||event.key==="ArrowUp")nextIndex=Math.max(0,currentIndex-1);
    if(event.key==="Home")nextIndex=0;if(event.key==="End")nextIndex=rendered.length-1;
    if(nextIndex!==null&&rendered[nextIndex]){
      event.preventDefault();const nextId=rendered[nextIndex].id;
      event.currentTarget.parentElement?.querySelectorAll(".graph-node")?.[nextIndex]?.focus();pick(nextId);return;
    }
    if(event.key==="Enter"||event.key===" "){event.preventDefault();pick(nodeId);}
  };
  async function requestExecution(endpoint,payload){
    setExecutionBusy(true);setExecutionError("");
    try{
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json().catch(()=>({error:"El servidor devolvió una respuesta no válida."}));
      if(!response.ok)throw new Error(data.error||("HTTP "+response.status));
      return data;
    }catch(reason){setExecutionError(reason?.message||String(reason));return null;}
    finally{setExecutionBusy(false);}
  }
  async function createExecutionPlan(){
    try{
      const parsed=JSON.parse(executionRequests);
      const steps=Array.isArray(parsed)?parsed:parsed.steps;
      if(!Array.isArray(steps))throw new Error("El JSON debe ser un array de pasos o un objeto { steps: [...] }.");
      const plan=await requestExecution("/api/plan",{steps});
      if(plan){setExecutionPlan(plan);setExecutionResult(null);}
    }catch(reason){setExecutionError(reason?.message||String(reason));}
  }
  async function runExecutionPlan(){
    if(!executionPlan)return;
    const result=await requestExecution("/api/execute",{plan:executionPlan});
    if(result)setExecutionResult(result);
  }
  const useSelectedNodePlan=()=>{
    if(!selected)return;
    setExecutionRequests(JSON.stringify([{id:"inspect-selected-node",tool:"graph.node",input:{id:selected}}],null,2));
    setExecutionPlan(null);setExecutionResult(null);setExecutionError("");
  };
  if(error)return <main className="loading"><h1>Graph Explorer</h1><p role="alert">{error}</p></main>;
  if(!rawGraph)return <main className="loading"><span className="eyebrow">KGE · LOCAL DEVELOPER TOOL</span><h1>Preparando el grafo…</h1><p>Recuperando snapshot JSON y procedencia.</p></main>;
  const start=filtered.length?safePage*PAGE_SIZE+1:0,end=Math.min((safePage+1)*PAGE_SIZE,filtered.length);

  return <main className="shell">
    <header className="topbar">
      <div><span className="eyebrow">ENGINEERING KNOWLEDGE SYSTEM</span><h1>Graph Explorer</h1><p>Exploración local de arquitectura, operaciones y evidencia.</p></div>
      <div className="snapshot"><span>PROJECT</span><strong>{label(rawGraph.project)}</strong><span>COMMIT</span><code>{rawGraph.meta?.sha||"fixture"}</code><span>RUN · ATTEMPT</span><strong>{label(rawGraph.meta?.runId)} · {label(rawGraph.meta?.runAttempt)}</strong></div>
    </header>
    {integrityCount>0&&<p className="integrity-warning" role="alert">Snapshot parcialmente inválido: {index.integrity.duplicateNodeIds.length} IDs de nodo duplicados, {index.integrity.duplicateEdgeIds.length} IDs de relación duplicados y {index.integrity.invalidEdgeIds.length} relaciones con extremos inválidos. Se excluyeron los registros ambiguos.</p>}
    <section className="metric-row" aria-label="Resumen de snapshot">
      <div><strong>{nodes.length.toLocaleString("en-US")}</strong><span>NODOS VÁLIDOS</span></div>
      <div><strong>{edges.length.toLocaleString("en-US")}</strong><span>RELACIONES VÁLIDAS</span></div>
      {DIMENSIONS.map(d=><div key={d} style={{"--tone":COLORS[d]}}><strong>{countByDimension[d]}</strong><span>{d.toUpperCase()}</span></div>)}
    </section>
    <section className="workspace">
      <aside className="filters">
        <div className="section-head"><span className="eyebrow">EXPLORATION</span><h2>Explorar</h2></div>
        <label htmlFor="graph-search">Buscar por nombre, ID o ruta</label>
        <input id="graph-search" value={search} onChange={event=>{setSearch(event.target.value);setListPage(0);}} placeholder="Ej. approval-gate, App.jsx…"/>
        <label htmlFor="dimension-filter">Dimensión</label>
        <select id="dimension-filter" value={dimension} onChange={event=>{setDimension(event.target.value);setListPage(0);}}>
          <option value="all">Todas las dimensiones</option>{DIMENSIONS.map(d=><option key={d} value={d}>{d}</option>)}
        </select>
        <label htmlFor="type-filter">Tipo de nodo</label>
        <select id="type-filter" value={type} onChange={event=>{setType(event.target.value);setListPage(0);}}>
          <option value="all">Todos los tipos</option>{types.map(item=><option key={item} value={item}>{item}</option>)}
        </select>
        <div className="legend"><h3>Capas</h3>{DIMENSIONS.map(d=><div key={d}><i style={{background:COLORS[d]}}/>{d}</div>)}</div>
        <div className="section-head lower"><span className="eyebrow">RESULTS</span><h2>Nodos <small>{filtered.length.toLocaleString("en-US")}</small></h2></div>
        <div className="node-list" role="region" aria-label="Alternativa textual del grafo">
          {pageItems.map(node=><button key={node.id} className={selected===node.id?"node-row selected":"node-row"} aria-current={selected===node.id?"true":undefined} onClick={()=>pick(node.id)}>
            <i style={{background:COLORS[node.dimension]||"#667085"}}/><span>{node.name||node.id}</span><small>{node.type}</small>
          </button>)}
          {!filtered.length&&<p className="muted">No hay nodos con estos filtros.</p>}
        </div>
        <div className="list-pagination" aria-label="Paginación de la alternativa textual">
          <p aria-live="polite">Mostrando {start.toLocaleString("en-US")}–{end.toLocaleString("en-US")} de {filtered.length.toLocaleString("en-US")}</p>
          <div><button onClick={()=>setListPage(page=>Math.max(0,page-1))} disabled={safePage===0}>Anterior</button>
            <span>Página {safePage+1} / {pageCount}</span>
            <button onClick={()=>setListPage(page=>Math.min(pageCount-1,page+1))} disabled={safePage>=pageCount-1}>Siguiente</button></div>
        </div>
      </aside>
      <section className="graph-column">
        <div className="canvas-head">
          <div><span className="eyebrow">GRAPH CANVAS</span><h2>Arquitectura y relaciones</h2><p>El canvas resume hasta {CANVAS_LIMIT} nodos; la alternativa textual permite recorrer el inventario completo.</p></div>
          <div className="canvas-actions"><button onClick={()=>zoomBy(-.15)} aria-label="Alejar">−</button><output aria-label="Zoom">{Math.round(zoom*100)}%</output><button onClick={()=>zoomBy(.15)} aria-label="Acercar">+</button><button onClick={()=>{setZoom(1);setPan({x:0,y:0});}} aria-label="Restablecer vista">Reset</button></div>
        </div>
        <div className="canvas" onPointerMove={event=>{if(drag)setPan(value=>({x:value.x+event.movementX,y:value.y+event.movementY}));}} onPointerUp={()=>setDrag(null)} onPointerLeave={()=>setDrag(null)}>
          <svg viewBox={"0 0 1320 "+canvasHeight} role="group" aria-label="Grafo dirigido del proyecto. Usa las flechas para recorrer los nodos visibles.">
            <defs><marker id="edge-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#9BAEC8"/></marker></defs>
            <g transform={"translate("+pan.x+" "+pan.y+") scale("+zoom+")"}>
              {renderedEdges.map((edge,index)=>{
                const from=positions.get(edge.from),to=positions.get(edge.to);if(!from||!to)return null;
                const highlighted=pathResult?.includes(edge.from)&&pathResult?.includes(edge.to);
                const related=edge.from===selected||edge.to===selected;
                const dx=to.x-from.x,dy=to.y-from.y,distance=Math.max(1,Math.hypot(dx,dy));
                const bend=((hashEdge(edge.id)%5)-2)*Math.min(15,distance*.035);
                const cx=(from.x+to.x)/2-(dy/distance)*bend,cy=(from.y+to.y)/2+(dx/distance)*bend;
                return <path key={edge.id} d={"M "+from.x+" "+from.y+" Q "+cx+" "+cy+" "+to.x+" "+to.y} markerEnd={edge.direction==="directed"?"url(#edge-arrow)":undefined} className={highlighted?"edge highlighted":related?"edge related":"edge"} aria-hidden="true"/>;
              })}
              {rendered.map(node=>{
                const point=positions.get(node.id);
                if(!point)return null;
                const related=node.id===selected||(index.incoming.get(selected)||[]).some(edge=>edge.from===node.id)||(index.outgoing.get(selected)||[]).some(edge=>edge.to===node.id);
                const showLabel=node.id===selected||related||zoom>=1.25;
                return <g key={node.id} role="button" tabIndex={node.id===focusableCanvasId?0:-1} aria-label={node.name+" · "+node.type} aria-pressed={selected===node.id} className={selected===node.id?"graph-node active":related?"graph-node related":"graph-node"} transform={"translate("+point.x+" "+point.y+")"} onClick={()=>pick(node.id)} onKeyDown={event=>handleGraphNodeKey(event,node.id)}>
                  <circle r={selected===node.id?12:related?8:6} fill={COLORS[node.dimension]||"#667085"}/>
                  {showLabel&&<text x="13" y="4">{String(node.name||node.id).length>30?String(node.name||node.id).slice(0,28)+"…":node.name||node.id}</text>}
                </g>;
              })}
            </g>
          </svg>
          {(filtered.length>rendered.length||edges.length>renderedEdges.length)&&<div className="canvas-note">El canvas dibuja {rendered.length.toLocaleString("en-US")} nodos y {renderedEdges.length.toLocaleString("en-US")} relaciones. Usa la alternativa textual paginada y la búsqueda para recorrer el inventario completo.</div>}
        </div>
        <div className="tabs" role="tablist" aria-label="Paneles de análisis" onKeyDown={event=>handleTabKey(event,tab)}>
          {[["graph","Nodo"],["path","Ruta"],["impact","Impacto"],["diff","Diff / historial"],["execution","Ejecución"]].map(([id,title])=><button key={id} ref={element=>{tabRefs.current[id]=element;}} id={"tab-"+id} role="tab" aria-selected={tab===id} aria-controls={"panel-"+id} tabIndex={tab===id?0:-1} onClick={()=>setTab(id)}>{title}</button>)}
        </div>
        {tab==="graph"&&<section id="panel-graph" role="tabpanel" aria-labelledby="tab-graph" tabIndex={0} className="detail-panel" aria-live="polite">
          {active?<><div className="detail-head"><div><span className="eyebrow">SELECTED NODE</span><h2>{active.name||active.id}</h2></div><span className="type-pill">{active.type}</span></div>
            <code className="node-id">{active.id}</code><p>{active.description||"Sin descripción disponible en la fuente."}</p>
            <div className="detail-grid"><div><span>Estado epistémico</span><strong>{active.provenance?.state||"—"}</strong></div><div><span>Dimensión</span><strong>{active.dimension||"—"}</strong></div><div><span>Ruta</span><strong>{active.path||"—"}</strong></div><div><span>Commit</span><strong>{rawGraph.meta?.sha||"—"}</strong></div></div>
            <div className="detail-columns">
              <div><h3>Dependencias / salidas ({outgoing.length})</h3>{outgoing.slice(0,30).map(edge=><button key={edge.id} className="relation-row" onClick={()=>pick(edge.to)}><span>{edge.type}</span><strong>{index.nodeById.get(edge.to)?.name||edge.to}</strong></button>)}</div>
              <div><h3>Referencias entrantes ({incoming.length})</h3>{incoming.slice(0,30).map(edge=><button key={edge.id} className="relation-row" onClick={()=>pick(edge.from)}><span>{edge.type}</span><strong>{index.nodeById.get(edge.from)?.name||edge.from}</strong></button>)}</div>
            </div>
            {active.provenance?.source&&<div className="source-meta"><h3>Procedencia</h3><code>{active.provenance.source.path||"—"}{active.provenance.source.lineStart?" · L"+active.provenance.source.lineStart:""}</code><p>Adaptador: {active.provenance.source.adapter||"—"} · Regla: {active.provenance.source.rule||"—"}</p>{active.provenance.source.sha256&&<p>SHA-256 de fuente: <code>{active.provenance.source.sha256}</code></p>}</div>}
            <div className="source-meta"><h3>Pruebas verificadas relacionadas ({validatingTests.length})</h3>{validatingTests.length?validatingTests.map(node=><div key={node.id}><code>{node.id}</code><p>{node.name} · {node.provenance?.state||"—"}</p></div>):<p className="muted">No hay una relación validates/verified para este nodo.</p>}</div>
            <div className="source-meta"><h3>Evidencias relacionadas ({evidenceLinks.length})</h3>{evidenceLinks.length?evidenceLinks.map(item=><div key={item.edge.id}><code>{item.node.id}</code><p>{item.node.name} · {item.edge.type} · {item.edge.state}</p></div>):<p className="muted">No hay una evidencia vinculada a este nodo.</p>}</div>
            {Object.keys(active.metadata||{}).length>0&&<details className="source-meta"><summary>Metadatos disponibles</summary><pre>{JSON.stringify(active.metadata,null,2)}</pre></details>}
          </>:<p className="muted">El grafo está vacío. No hay nodos para seleccionar.</p>}
        </section>}
        {tab==="path"&&<section id="panel-path" role="tabpanel" aria-labelledby="tab-path" tabIndex={0} className="detail-panel">
          <h2>Ruta dirigida entre nodos</h2><label htmlFor="path-target">Destino</label>
          <input id="path-target" value={targetQuery} onChange={event=>{setTargetQuery(event.target.value);setTarget("");setPathAttempted(false);}} placeholder="Buscar nodo por nombre, ID o ruta"/>
          {targetMatches.length>0&&<div className="target-results" role="listbox" aria-label="Resultados de destinos">{targetMatches.map(node=><button key={node.id} role="option" aria-selected={target===node.id} className="target-result" onClick={()=>chooseTarget(node)}><strong>{node.name||node.id}</strong><small>{node.id}</small></button>)}</div>}
          <p className="muted">{target?"Destino seleccionado: "+(index.nodeById.get(target)?.name||target):"Escribe para buscar entre todos los nodos del snapshot; no se crean miles de opciones DOM."}</p>
          <button className="primary" onClick={focusPath} disabled={!selected||!target}>Calcular ruta más corta</button>
          {pathAttempted&&pathResult&&<div className="path-result" aria-live="polite"><strong>Ruta encontrada · {pathResult.length} nodos</strong><p>{pathResult.map(id=>index.nodeById.get(id)?.name||id).join(" → ")}</p><ol>{pathResult.map(id=><li key={id}><code>{id}</code></li>)}</ol></div>}
          {pathAttempted&&!pathResult&&<p className="muted" role="status">No existe una ruta dirigida entre el nodo seleccionado y el destino indicado.</p>}
        </section>}
        {tab==="impact"&&<section id="panel-impact" role="tabpanel" aria-labelledby="tab-impact" tabIndex={0} className="detail-panel">
          <h2>Impacto del nodo seleccionado</h2><p className="muted">El cálculo se realiza sobre las relaciones del nodo activo. Las relaciones inferidas son indicios, no cobertura verificada.</p>
          {selectedImpact?.length>0?<><p><strong>{active?.name||selected}</strong> · {selectedImpact.length-1} nodos relacionados.</p><ul className="impact-list">{selectedImpact.filter(item=>item.depth>0).slice(0,80).map(item=><li key={item.id}><button onClick={()=>pick(item.id)}><strong>{item.node?.name||item.id}</strong></button> · {item.classification} · {item.reason} · {item.node?.provenance?.state||"unknown"}</li>)}</ul>{selectedImpact.length>81&&<p className="muted">Mostrando 80 de {selectedImpact.length-1} relaciones de impacto.</p>}</>:<p className="muted">No hay un nodo seleccionado o no existen relaciones de impacto en el snapshot.</p>}
          {snapshotImpact?.affected?.length>0&&<details className="source-meta"><summary>Impacto asociado al diff del snapshot ({snapshotImpact.affected.length})</summary><ul>{snapshotImpact.affected.slice(0,80).map(item=><li key={item.id}>{item.node?.name||item.id} · {item.classification}</li>)}</ul></details>}
        </section>}
        {tab==="diff"&&<section id="panel-diff" role="tabpanel" aria-labelledby="tab-diff" tabIndex={0} className="detail-panel">
          <h2>Diff / evolución del snapshot</h2><p>Digest canónico: <code>{rawGraph.digest||"no disponible"}</code></p><p>SHA: <code>{rawGraph.meta?.sha||"no disponible"}</code></p><p>Run: {label(rawGraph.meta?.runId)} · Attempt: {label(rawGraph.meta?.runAttempt)}</p>
          {diff?<><div className="diff-summary"><span>Nodos · +{diff.nodes?.added?.length||0} / −{diff.nodes?.removed?.length||0} / ~{diff.nodes?.modified?.length||0}</span><span>Relaciones · +{diff.edges?.added?.length||0} / −{diff.edges?.removed?.length||0} / ~{diff.edges?.modified?.length||0}</span></div>
            <div className="diff-grid">
              <div><h3>Nodos cambiados ({nodeChanges.length})</h3>{nodeChanges.slice(0,diffVisible).map(item=>{
                const current=index.nodeById.get(item.id);
                const title=item.kind==="modified"?(item.after?.name||current?.name||item.id)+" · modificado":current?.name||item.id;
                return <button key={item.kind+item.id} className={"diff-item "+item.kind} onClick={()=>item.kind!=="removed"&&current&&pick(item.id)} disabled={item.kind==="removed"||!current}><span>{item.kind==="added"?"+":item.kind==="removed"?"−":"~"}</span><strong>{title}</strong><small>{item.id}</small></button>;
              })}</div>
              <div><h3>Relaciones cambiadas ({edgeChanges.length})</h3>{edgeChanges.slice(0,diffVisible).map(item=>{
                const edge=item.kind==="modified"?item.after:index.edgeById.get(item.id);
                const detail=edge?(index.nodeById.get(edge.from)?.name||edge.from)+" → "+(index.nodeById.get(edge.to)?.name||edge.to)+" · "+edge.type:item.id;
                return <button key={item.kind+item.id} className={"diff-item "+item.kind} onClick={()=>edge&&pick(edge.from)} disabled={item.kind==="removed"||!edge}><span>{item.kind==="added"?"+":item.kind==="removed"?"−":"~"}</span><strong>{detail}</strong><small>{item.id}</small></button>;
              })}</div>
            </div>
            {(nodeChanges.length>diffVisible||edgeChanges.length>diffVisible)&&<button className="secondary" onClick={()=>setDiffVisible(value=>value+40)}>Mostrar más cambios</button>}
          </>:<p className="muted">No existe un diff previo para este snapshot.</p>}
        </section>}
        {tab==="execution"&&<section id="panel-execution" role="tabpanel" aria-labelledby="tab-execution" tabIndex={0} className="detail-panel execution-panel">
          <h2>Execution Engine · consultas declarativas</h2>
          <p className="muted">Construye un plan de consultas sobre este snapshot. Solo se admiten herramientas registradas de lectura; no se ejecutan comandos, scripts del repositorio ni escrituras.</p>
          <div className="execution-toolbar">
            <button className="secondary" onClick={useSelectedNodePlan} disabled={!selected}>Usar nodo seleccionado</button>
            <button className="primary" onClick={createExecutionPlan} disabled={executionBusy}>Validar y generar plan</button>
            <button className="secondary" onClick={runExecutionPlan} disabled={!executionPlan||executionBusy}>Ejecutar plan</button>
          </div>
          <label htmlFor="execution-requests">Pasos JSON (máximo 100)</label>
          <textarea id="execution-requests" value={executionRequests} onChange={event=>{setExecutionRequests(event.target.value);setExecutionPlan(null);setExecutionResult(null);}} spellCheck="false" rows={9}/>
          {executionBusy&&<p role="status">Procesando consulta de solo lectura…</p>}
          {executionError&&<p className="execution-error" role="alert">{executionError}</p>}
          {executionPlan&&<div className="source-meta" aria-live="polite">
            <h3>Plan validado · {executionPlan.steps?.length||0} pasos</h3>
            <p>Plan ID: <code>{executionPlan.planId}</code></p>
            <p>Digest del grafo: <code>{executionPlan.graphDigest}</code></p>
            <div className="execution-steps">{executionPlan.steps?.map(step=><article key={step.id} className="execution-step">
              <div><strong>{step.id}</strong><span className={"execution-status "+step.status}>{step.status}</span></div>
              <p>{step.tool} · {step.mode} · {step.description}</p>
              <small>Soporte: {step.support?.nodeIds?.length||0} nodos · {step.support?.edgeIds?.length||0} relaciones · {step.support?.sourcePaths?.length||0} rutas · {step.support?.epistemicLevel||"—"}</small>
              {step.blockedReasons?.length>0&&<p className="execution-error">{step.blockedReasons.join("; ")}</p>}
            </article>)}</div>
          </div>}
          {executionResult&&<div className="source-meta" aria-live="polite">
            <h3>Resultado de ejecución</h3>
            <p><strong>{executionResult.summary?.ok?"Completado":"Con incidencias"}</strong> · {executionResult.summary?.completed||0}/{executionResult.summary?.total||0} completados · {executionResult.policy}</p>
            {executionResult.results?.map(item=><article key={item.id} className="execution-step">
              <div><strong>{item.id}</strong><span className={"execution-status "+item.status}>{item.status}</span></div>
              {item.reason&&<p className="execution-error">{item.reason}</p>}
              {item.resultSha256&&<small>SHA-256 resultado: {item.resultSha256}</small>}
              {item.result&&<pre>{JSON.stringify(item.result,null,2)}</pre>}
            </article>)}
          </div>}
        </section>}
      </section>
    </section>
    <footer><span>KGE {rawGraph.engineVersion||"—"} · Schema {rawGraph.schemaVersion||"—"}</span><span>Datos locales · No es una interfaz pública de P.P.S.</span></footer>
  </main>;
}
createRoot(document.getElementById("root")).render(<App/>);
