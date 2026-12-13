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
export async function mockSupabase(page,{role=null,userId="00000000-0000-4000-8000-000000000901",fixtures={},duplicateVoteConflict=false}={}){
  const requests=[];
  const rpcCalls=[];
  const storageUploads=[];
  const storageDeletes=[];
  const voteInserts=[];
  const data={
    participants:[],proposals:openProposals,options,votes:[],tallies,
    invites:[],roles:role?[{user_id:userId,role,assigned_by:userId,created_at:"2026-01-01T00:00:00Z"}]:[],
    audit:[],...fixtures
  };
  await page.route("**/storage/v1/object/**",async route=>{
    const request=route.request();
    const url=new URL(request.url());
    const objectPrefix="/storage/v1/object/";
    const target=url.pathname.slice(objectPrefix.length);
    requests.push({method:request.method(),path:url.pathname,intercepted:true});
    if(request.method()==="POST"&&target.startsWith("proposal-images/")){
      const path=decodeURIComponent(target.slice("proposal-images/".length));
      storageUploads.push(path);
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({Key:`proposal-images/${path}`})});
      return;
    }
    if(request.method()==="DELETE"&&target==="proposal-images"){
      const body=request.postDataJSON()||{};
      const paths=Array.isArray(body.prefixes)?body.prefixes:[];
      storageDeletes.push(...paths);
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({message:"Successfully deleted"})});
      return;
    }
    await route.fulfill({status:404,contentType:"application/json",body:JSON.stringify({message:"mock_storage_endpoint_not_allowlisted"})});
  });
  await page.route("**/rest/v1/**",async route=>{
    const request=route.request(),url=new URL(request.url()),table=url.pathname.split("/").pop();
    requests.push({method:request.method(),path:url.pathname,intercepted:true});
    if(request.method()==="POST"&&url.pathname==="/rest/v1/rpc/claim_admin_invite"){
      await route.fulfill({status:204,body:""});return;
    }
    if(request.method()==="POST"&&table==="votes"){
      const body=request.postDataJSON()||{};
      voteInserts.push(body);
      if(role!=="student"||body.user_id!==userId||
         !(data.participants||[]).some(row=>row.user_id===userId&&row.is_active)){
        await route.fulfill({status:403,contentType:"application/json",body:JSON.stringify({message:"student participant required"})});
        return;
      }
      const existingVote=(data.votes||[]).find(row=>row.proposal_id===body.proposal_id&&row.user_id===body.user_id);
      if(duplicateVoteConflict&&!existingVote){
        data.votes.push({
          id:"00000000-0000-4000-8000-000000000201",
          proposal_id:body.proposal_id,option_id:body.option_id,user_id:body.user_id,
          status:"pending",comment:body.comment??null,reviewed_at:null,reviewed_by:null,
          created_at:"2026-01-01T00:00:00Z"
        });
        await route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({code:"23505",message:"duplicate vote"})});
        return;
      }
      if(existingVote){
        await route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({code:"23505",message:"duplicate vote"})});
        return;
      }
      const inserted={
        id:"00000000-0000-4000-8000-0000000002"+String(data.votes.length+1).padStart(3,"0"),
        ...body,status:"pending",reviewed_at:null,reviewed_by:null,created_at:"2026-01-06T12:00:00Z"
      };
      data.votes.push(inserted);
      await route.fulfill({status:201,contentType:"application/json",body:JSON.stringify([inserted])});
      return;
    }
    if(request.method()==="POST"&&url.pathname==="/rest/v1/participants"){
      const body=request.postDataJSON()||[];
      const rows=Array.isArray(body)?body:[body];
      data.participants.push(...rows.map((row,index)=>({
        id:"00000000-0000-4000-8000-"+String(1000+index+data.participants.length).padStart(12,"0"),
        ...row,created_at:"2026-01-06T12:00:00Z"
      })));
      await route.fulfill({status:201,contentType:"application/json",body:JSON.stringify(rows)});
      return;
    }
    if(request.method()==="POST"&&url.pathname.startsWith("/rest/v1/rpc/")){
      const name=table;
      const body=request.postDataJSON()||{};
      rpcCalls.push({name,body});
      const fail=(message,status=403)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify({message})});
      let result=null;
      if(name==="update_own_student_profile"){
        if(role!=="student") { await fail("student only"); return; }
        result=(data.participants||[]).find(row=>row.user_id===userId&&row.is_active);
        if(!result) { await fail("participant missing",404); return; }
        Object.assign(result,{
          first_name:body.p_first_name,second_name:body.p_second_name||null,
          last_name:body.p_last_name,second_last_name:body.p_second_last_name||null,
          group_name:body.p_group_name
        });
      }else if(name==="update_participant_profile"){
        if(!["owner","coowner","admin"].includes(role)) { await fail("staff only"); return; }
        if(role!=="owner"&&body.p_is_active!=null) { await fail("owner only"); return; }
        result=(data.participants||[]).find(row=>row.id===body.p_participant_id);
        if(!result) { await fail("participant missing",404); return; }
        Object.assign(result,{
          first_name:body.p_first_name,second_name:body.p_second_name||null,
          last_name:body.p_last_name,second_last_name:body.p_second_last_name||null,
          academic_year:body.p_academic_year,group_name:body.p_group_name
        });
        if(role==="owner"&&body.p_is_active!=null) result.is_active=body.p_is_active;
      }else if(name==="create_proposal_with_option"){
        if(!["owner","coowner","admin"].includes(role)) { await fail("staff only"); return; }
        const id="00000000-0000-4000-8000-000000000801";
        result={
          id,title:body.p_title,description:body.p_description,category:body.p_category,
          image_url:body.p_image_url,status:"draft",starts_at:body.p_starts_at,
          ends_at:body.p_ends_at,results_published:false,created_by:userId,
          created_at:"2026-01-04T12:00:00Z",updated_at:"2026-01-04T12:00:00Z"
        };
        data.proposals.push(result);
        data.options.push({id:"00000000-0000-4000-8000-000000000802",proposal_id:id,label:body.p_option_label,description:"",sort_order:0,created_by:userId});
      }else if(name==="update_proposal_draft"){
        result=(data.proposals||[]).find(row=>row.id===body.p_proposal_id);
        if(!result||(!["owner"].includes(role)&&result.created_by!==userId)) { await fail("not allowed"); return; }
        Object.assign(result,{title:body.p_title,description:body.p_description,category:body.p_category,image_url:body.p_image_url,starts_at:body.p_starts_at,ends_at:body.p_ends_at});
      }else if(name==="submit_proposal_for_review"){
        result=(data.proposals||[]).find(row=>row.id===body.p_proposal_id);
        if(!result||(!["owner"].includes(role)&&result.created_by!==userId)) { await fail("not allowed"); return; }
        result.status="pending_review";result.submitted_at="2026-01-04T12:00:00Z";
      }else if(name==="review_proposal"){
        if(role!=="owner") { await fail("owner only"); return; }
        result=(data.proposals||[]).find(row=>row.id===body.p_proposal_id&&row.status==="pending_review");
        if(!result) { await fail("not pending",409); return; }
        Object.assign(result,{status:body.p_decision,review_note:body.p_note||null,reviewed_by:userId,reviewed_at:"2026-01-05T12:00:00Z"});
      }else if(name==="set_proposal_status"){
        if(role!=="owner") { await fail("owner only"); return; }
        result=(data.proposals||[]).find(row=>row.id===body.p_proposal_id);
        if(!result||!["approved","closed"].includes(result.status)&&body.p_status==="open") { await fail("invalid transition",409); return; }
        result.status=body.p_status;
      }else{
        await fail("mock_rpc_not_allowlisted: "+name,404);return;
      }
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
      return;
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
  return {requests,rpcCalls,storageUploads,storageDeletes,voteInserts,data};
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
