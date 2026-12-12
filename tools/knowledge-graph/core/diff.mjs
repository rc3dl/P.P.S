import { canonicalize } from "./normalize.mjs";
function byId(items){return new Map(items.map(x=>[x.id,x]));}
export function diffGraphs(before,after) {
  const a=byId(before.nodes),b=byId(after.nodes),ea=byId(before.edges),eb=byId(after.edges);
  const changed=(left,right)=>[...left.keys()].filter(id=>right.has(id)&&canonicalize(left.get(id))!==canonicalize(right.get(id))).map(id=>({id,before:left.get(id),after:right.get(id)})).sort((x,y)=>x.id.localeCompare(y.id));
  return {
    from:{sha:before.meta?.sha||null,digest:before.digest||null},
    to:{sha:after.meta?.sha||null,digest:after.digest||null},
    nodes:{added:[...b.keys()].filter(id=>!a.has(id)).sort(),removed:[...a.keys()].filter(id=>!b.has(id)).sort(),modified:changed(a,b)},
    edges:{added:[...eb.keys()].filter(id=>!ea.has(id)).sort(),removed:[...ea.keys()].filter(id=>!eb.has(id)).sort(),modified:changed(ea,eb)}
  };
}
