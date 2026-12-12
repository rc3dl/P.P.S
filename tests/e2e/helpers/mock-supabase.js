const publishedProposals=[
  {id:"00000000-0000-4000-8000-000000000011",title:"Fixture · Prenda A",description:"Resultado sintético A.",category:"prenda",image_url:null,created_at:"2026-01-03T00:00:00Z"},
  {id:"00000000-0000-4000-8000-000000000012",title:"Fixture · Prenda B",description:"Resultado sintético B.",category:"prenda",image_url:null,created_at:"2026-01-02T00:00:00Z"},
  {id:"00000000-0000-4000-8000-000000000013",title:"Fixture · Nombre",description:"Resultado sintético de identidad.",category:"nombre",image_url:null,created_at:"2026-01-01T00:00:00Z"}
];
const openProposals=[
  {id:"00000000-0000-4000-8000-000000000001",title:"Fixture · propuesta abierta",description:"Datos sintéticos exclusivos de pruebas.",category:"prenda",image_url:null,starts_at:null,ends_at:null,created_at:"2026-01-01T00:00:00Z"}
];
const options=[
  {id:"00000000-0000-4000-8000-000000000101",proposal_id:openProposals[0].id,label:"Opción de prueba",description:null,sort_order:0},
  {id:"00000000-0000-4000-8000-000000000111",proposal_id:publishedProposals[0].id,label:"Resultado A",description:null,sort_order:0},
  {id:"00000000-0000-4000-8000-000000000112",proposal_id:publishedProposals[1].id,label:"Resultado B",description:null,sort_order:0},
  {id:"00000000-0000-4000-8000-000000000113",proposal_id:publishedProposals[2].id,label:"Resultado C",description:null,sort_order:0}
];
const tallies=[
  {proposal_id:publishedProposals[0].id,option_id:options[1].id,vote_count:8},
  {proposal_id:publishedProposals[1].id,option_id:options[2].id,vote_count:3},
  {proposal_id:publishedProposals[2].id,option_id:options[3].id,vote_count:5}
];
function idsFrom(url){
  const match=(url.searchParams.get("proposal_id")||"").match(/^in\.\((.*)\)$/);
  return match?new Set(match[1].split(",").map(value=>value.replace(/^"|"$/g,""))):null;
}
export async function mockSupabase(page,{role=null,userId="00000000-0000-4000-8000-000000000901",fixtures={}}={}){
  const requests=[];
  const data={
    participants:[],proposals:openProposals,options,votes:[],tallies,
    invites:[],roles:role?[{user_id:userId,role,assigned_by:userId,created_at:"2026-01-01T00:00:00Z"}]:[],
    audit:[],...fixtures
  };
  await page.route("**/rest/v1/**",async route=>{
    const request=route.request(),url=new URL(request.url()),table=url.pathname.split("/").pop();
    requests.push({method:request.method(),path:url.pathname,intercepted:true});
    if(request.method()==="POST"&&url.pathname==="/rest/v1/rpc/claim_admin_invite"){
      await route.fulfill({status:204,body:""});return;
    }
    if(request.method()==="GET"&&table==="voting_proposals"){
      const rows=data.proposals||[];
      const result=url.searchParams.get("status")==="eq.open"?rows.filter(item=>item.status==="open"):
        url.searchParams.get("results_published")==="eq.true"?rows.filter(item=>item.results_published):rows;
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});return;
    }
    if(request.method()==="GET"&&table==="voting_options"){
      const rows=data.options||[],ids=idsFrom(url),result=ids?rows.filter(item=>ids.has(item.proposal_id)):rows;
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});return;
    }
    if(request.method()==="GET"&&table==="vote_tallies"){
      const rows=data.tallies||[],ids=idsFrom(url),result=ids?rows.filter(item=>ids.has(item.proposal_id)):rows;
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});return;
    }
    if(request.method()==="GET"&&["participants","user_roles","votes","admin_invites","admin_audit_log"].includes(table)){
      const rows=table==="participants"?data.participants:
        table==="user_roles"?data.roles:
        table==="votes"?data.votes:
        table==="admin_invites"?data.invites:data.audit;
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(rows||[])});return;
    }
    await route.fulfill({status:404,contentType:"application/json",body:JSON.stringify({code:"mock_endpoint_not_allowlisted"})});
  });
  await page.route("**/auth/v1/**",async route=>{
    const request=route.request();
    requests.push({method:request.method(),path:new URL(request.url()).pathname,intercepted:true});
    await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({code:"mock_auth_unavailable",message:"Synthetic test auth is not configured."})});
  });
  return {requests};
}

export async function seedSupabaseSession(page,{userId="00000000-0000-4000-8000-000000000901",email="owner@example.test"}={}){
  const now=Math.floor(Date.now()/1000);
  const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
  const accessToken=encode({alg:"HS256",typ:"JWT"})+"."+encode({
    sub:userId,aud:"authenticated",role:"authenticated",email,exp:now+3600,iat:now,
    app_metadata:{provider:"email",providers:["email"]},user_metadata:{}
  })+".synthetic-signature";
  const session={
    access_token:accessToken,refresh_token:"synthetic-refresh-token",token_type:"bearer",
    expires_in:3600,expires_at:now+3600,user:{
      id:userId,aud:"authenticated",role:"authenticated",email,
      app_metadata:{provider:"email",providers:["email"]},user_metadata:{},
      created_at:"2026-01-01T00:00:00.000Z"
    }
  };
  await page.addInitScript(({storageKey,value})=>localStorage.setItem(storageKey,value),{
    storageKey:"sb-arkojjyaqufiztrycksl-auth-token",value:JSON.stringify(session)
  });
  return {userId,email};
}
