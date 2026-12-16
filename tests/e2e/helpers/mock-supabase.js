import { defaultPermissionsForRole, STAFF_PERMISSION_KEYS } from "../../../src/lib/permissions.js";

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
export function filterRowsByPostgrestParams(rows, url) {
  let filtered = Array.isArray(rows) ? [...rows] : [];
  for (const [column, expression] of url.searchParams) {
    if (["select", "order", "limit", "offset"].includes(column)) continue;

    if (expression.startsWith("eq.")) {
      const expected = expression.slice(3);
      filtered = filtered.filter((row) => String(row?.[column] ?? "") === expected);
    } else if (expression.startsWith("neq.")) {
      const expected = expression.slice(4);
      filtered = filtered.filter((row) => String(row?.[column] ?? "") !== expected);
    } else if (expression === "is.null") {
      filtered = filtered.filter((row) => row?.[column] == null);
    } else if (expression === "not.is.null") {
      filtered = filtered.filter((row) => row?.[column] != null);
    } else if (expression.startsWith("in.(") && expression.endsWith(")")) {
      const values = new Set(expression.slice(4, -1).split(",").map((value) =>
        value.trim().replace(/^"|"$/g, "")
      ));
      filtered = filtered.filter((row) => values.has(String(row?.[column] ?? "")));
    }
  }
  return filtered;
}

function idsFrom(url){
  const match=(url.searchParams.get("proposal_id")||"").match(/^in\.\((.*)\)$/);
  return match?new Set(match[1].split(",").map(value=>value.replace(/^"|"$/g,""))):null;
}
export async function mockSupabase(page,{role=null,userId="00000000-0000-4000-8000-000000000901",fixtures={},duplicateVoteConflict=false,publicProposalFailureGate=null,publicProposalFailureDelayMs=0,publicProposalSuccessDelayMs=0,roleLookupDelayMs=0,roleLookupGate=null,rpcFailures={}}={}){
  const requests=[];
  const rpcCalls=[];
  const storageUploads=[];
  const storageDeletes=[];
  const voteInserts=[];
  let publicProposalRequests=0;
  let publicProposalFailureRequests=0;
  let publicProposalSuccessRequests=0;
  let roleLookupRequests=0;
  const data={
    participants:[],proposals:openProposals,options,votes:[],tallies,
    invites:[],roles:role?[{user_id:userId,role,assigned_by:userId,created_at:"2026-01-01T00:00:00Z"}]:[],
    audit:[],staffPermissionOverrides:{},...fixtures
  };
  const effectiveCurrentPermissions=()=>{
    if(role==="owner")return defaultPermissionsForRole("owner");
    if(["admin","coowner"].includes(role)){
      const overrides=data.staffPermissionOverrides?.[userId];
      if(Array.isArray(overrides))return overrides;
    }
    return defaultPermissionsForRole(role);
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
      const forcedFailure=rpcFailures?.[name];
      if(forcedFailure){
        await fail(forcedFailure.message||("Synthetic RPC failure: "+name),forcedFailure.status||500);
        return;
      }
      let result=null;
      if(name==="find_existing_participant_emails"){
        const requested=new Set((Array.isArray(body.p_emails)?body.p_emails:[]).map(value=>String(value||"").trim().toLowerCase()));
        result=[...new Set((data.participants||[])
          .map(row=>String(row.email||"").trim().toLowerCase())
          .filter(email=>email&&requested.has(email)))];
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
        return;
      }
      if(name==="admin_vote_dashboard_summary"){
        const permissions=new Set(defaultPermissionsForRole(role));
        if(role!=="owner"&&!["results:read","results:manage","results:export"].some(key=>permissions.has(key))){
          await fail("Insufficient permissions to read the vote dashboard summary.");return;
        }
        const votes=data.votes||[];
        const approvedByProposal=new Map();
        const approvedRows=votes.filter(row=>row.status==="approved");
        const weekStart=Date.now()-6*24*60*60*1000;
        const daily=new Map();
        const dayInPanama=value=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).format(value);
        for(const row of approvedRows){
          const date=new Date(row.created_at||0);
          if(Number.isNaN(date.getTime())||date.getTime()<weekStart)continue;
          const day=dayInPanama(date);
          daily.set(day,(daily.get(day)||0)+1);
        }

        for(const tally of data.tallies||[]){
          approvedByProposal.set(tally.proposal_id,(approvedByProposal.get(tally.proposal_id)||0)+Number(tally.vote_count||0));
        }
        result={
          total_count:votes.length,
          pending_count:votes.filter(row=>row.status==="pending").length,
          approved_count:[...approvedByProposal.values()].reduce((sum,count)=>sum+count,0),
          rejected_count:votes.filter(row=>row.status==="rejected").length,
          approved_user_ids:[...new Set(votes.filter(row=>row.status==="approved"&&row.user_id).map(row=>row.user_id))].sort(),
          weekly_approved:[...daily].sort(([a],[b])=>a.localeCompare(b)).map(([day,count])=>({day,count})),
          approved_by_proposal:[...approvedByProposal.entries()].map(([proposal_id,vote_count])=>({proposal_id,vote_count}))
        };
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
        return;
      }
      if(name==="owner_list_staff_roles"){
        if(!new Set(effectiveCurrentPermissions()).has("roles:manage")){
          await fail("Insufficient permissions to list administrative roles.");return;
        }
        result=(data.roles||[])
          .filter(member=>["admin","coowner"].includes(member.role))
          .sort((left,right)=>left.role.localeCompare(right.role)||
            (left.email==null?1:right.email==null?-1:String(left.email).localeCompare(String(right.email))))
          .map(member=>({
            user_id:member.user_id,
            claimed_by:member.user_id,
            email:member.email??null,
            role:member.role,
            assigned_by:member.assigned_by??null,
            created_at:member.created_at??null,
            claimed_at:member.created_at??null
          }));
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
        return;
      }
      if(name==="owner_list_staff_permissions"){
        if(role!=="owner"){await fail("Only Owner can manage staff permissions.");return;}
        result=(data.roles||[])
          .filter(member=>["admin","coowner"].includes(member.role))
          .flatMap(member=>{
            const enabled=new Set(data.staffPermissionOverrides[member.user_id]??defaultPermissionsForRole(member.role));
            return STAFF_PERMISSION_KEYS.map(permission_key=>({
              user_id:member.user_id,
              email:member.email||member.role+"-"+String(member.user_id).slice(-4)+"@example.test",
              role:member.role,
              permission_key,
              enabled:enabled.has(permission_key)
            }));
          });
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
        return;
      }
      if(name==="owner_set_staff_permissions"){
        if(role!=="owner"){await fail("Only Owner can change staff permissions.");return;}
        const target=(data.roles||[]).find(member=>member.user_id===body.p_user_id&&["admin","coowner"].includes(member.role));
        const next=Array.isArray(body.p_enabled_permissions)?body.p_enabled_permissions:[];
        if(!target||next.some(key=>!STAFF_PERMISSION_KEYS.includes(key))){await fail("Invalid staff permission target or capability.",400);return;}
        data.staffPermissionOverrides[target.user_id]=[...new Set(next)];
        await route.fulfill({status:200,contentType:"application/json",body:"null"});
        return;
      }
      if(name==="owner_reset_staff_permissions"){
        if(role!=="owner"){await fail("Only Owner can reset staff permissions.");return;}
        const target=(data.roles||[]).find(member=>member.user_id===body.p_user_id&&["admin","coowner"].includes(member.role));
        if(!target){await fail("Invalid staff permission target.",400);return;}
        delete data.staffPermissionOverrides[target.user_id];
        await route.fulfill({status:200,contentType:"application/json",body:"null"});
        return;
      }
      if(name==="get_my_permissions"){
        result=effectiveCurrentPermissions();
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
        return;
      }
      if(name==="admin_list_participants"){
        if(!["owner","coowner","admin"].includes(role)){
          await fail("Insufficient permissions to list institutional participants.");return;
        }
        const groups=["A","B","C","D","E","F","G","H","I","J","K","L","M","N","Ñ","O","P","Q","R","S","T","U","V","W","X","Y"];
        const normalizeGroup=value=>{
          const raw=String(value||"").trim().toLocaleUpperCase("es");
          const match=raw.match(/^(?:12\\s*[°º]?\\s*)?([A-YÑ])$/u);
          return match?.[1]||"";
        };
        const fold=value=>String(value??"").toLocaleLowerCase("es").replace(/[áéíóúü]/g,char=>({á:"a",é:"e",í:"i",ó:"o",ú:"u",ü:"u"})[char]);
        const search=fold(body.p_search||"").trim();
        const year=String(body.p_academic_year||"").trim().replace("12º","12°");
        const group=body.p_group_name?normalizeGroup(body.p_group_name):"";
        const status=body.p_status||"all";
        const page=Math.max(1,Number(body.p_page||1));
        const pageSize=Math.min(100,Math.max(1,Number(body.p_page_size||50)));
        if(!["all","active","inactive"].includes(status)||
           !["group","name","grade","status","created_at"].includes(body.p_sort_by||"group")||
           !Number.isInteger(page)||!Number.isInteger(pageSize)){
          await fail("Invalid participant directory query",400);return;
        }
        const rows=(data.participants||[]).map(row=>({
          ...row,
          academic_year:row.academic_year||(/^12\\s*[°º]?\\s*[A-YÑ]$/iu.test(row.group_name||"")?"12°":null),
          normalized_group:normalizeGroup(row.group_name),
          search_key:fold([row.first_name,row.second_name,row.last_name,row.second_last_name,row.email,row.group_name].join(" "))
        }));
        const base=rows.filter(row=>
          (!search||row.search_key.includes(search))&&
          (!year||row.academic_year===year)&&
          (!group||row.normalized_group===group)
        );
        const totalActive=base.filter(row=>row.is_active).length;
        const totalInactive=base.filter(row=>!row.is_active).length;
        const filtered=base.filter(row=>status==="all"||(status==="active"?row.is_active:!row.is_active));
        const sortBy=body.p_sort_by||"group",ascending=body.p_sort_ascending!==false;
        const compare=(a,b)=>{
          let result=0;
          if(sortBy==="group"){
            result=groups.indexOf(a.normalized_group)-groups.indexOf(b.normalized_group);
            if(!result) result=fold([a.first_name,a.second_name,a.last_name,a.second_last_name].join(" ")).localeCompare(fold([b.first_name,b.second_name,b.last_name,b.second_last_name].join(" ")),"es");
          }else if(sortBy==="name") result=fold([a.first_name,a.second_name,a.last_name,a.second_last_name].join(" ")).localeCompare(fold([b.first_name,b.second_name,b.last_name,b.second_last_name].join(" ")),"es");
          else if(sortBy==="grade") result=Number.parseInt(a.academic_year||"0",10)-Number.parseInt(b.academic_year||"0",10);
          else if(sortBy==="status") result=Number(a.is_active)-Number(b.is_active);
          else if(sortBy==="created_at") result=String(a.created_at||"").localeCompare(String(b.created_at||""));
          if(!result) result=String(a.id).localeCompare(String(b.id));
          return ascending?result:-result;
        };
        filtered.sort(compare);
        const start=(page-1)*pageSize;
        result={
          items:filtered.slice(start,start+pageSize).map(({normalized_group,search_key,...row})=>row),
          total_count:filtered.length,active_count:totalActive,inactive_count:totalInactive,
          active_user_ids:rows.filter(row=>row.is_active&&row.user_id).map(row=>row.user_id),
          group_counts:groups.map(label=>({label,value:rows.filter(row=>row.is_active&&row.normalized_group===label).length})).filter(item=>item.value),
          available_academic_years:[...new Set(rows.map(row=>row.academic_year).filter(Boolean))].sort(),
          page,page_size:pageSize
        };
      }else if(name==="register_student_participant"){
        if(role!=="student"){await fail("Only student accounts can complete student registration.");return;}
        const groups=["A","B","C","D","E","F","G","H","I","J","K","L","M","N","Ñ","O","P","Q","R","S","T","U","V","W","X","Y"];
        const fields=["p_first_name","p_second_name","p_last_name","p_second_last_name"];
        if(fields.some(field=>typeof body[field]!=="string"||!body[field].trim()||body[field].length>70)){
          await fail("All four name fields are required.",400);return;
        }
        if(!groups.includes(String(body.p_group_name||"").trim().toLocaleUpperCase("es"))){
          await fail("Invalid group. Select one of the configured promotion groups.",400);return;
        }
        const email="unlinked.student@example.test";
        result=(data.participants||[]).find(row=>row.user_id===userId||String(row.email||"").toLowerCase()===email)||null;
        if(result){
          if(result.user_id&&result.user_id!==userId){await fail("This email is already linked to another student record.");return;}
          if(!result.is_active){await fail("This student record is inactive. Contact the promotion administration.");return;}
          if(!result.user_id)result.user_id=userId;
          for(const [column,param] of [["first_name","p_first_name"],["second_name","p_second_name"],["last_name","p_last_name"],["second_last_name","p_second_last_name"]]){
            if(!String(result[column]||"").trim())result[column]=body[param];
          }
        }else{
          result={
            id:"00000000-0000-4000-8000-000000000699",user_id:userId,email,
            first_name:body.p_first_name.trim(),second_name:body.p_second_name.trim(),
            last_name:body.p_last_name.trim(),second_last_name:body.p_second_last_name.trim(),
            academic_year:"12°",group_name:String(body.p_group_name).trim().toLocaleUpperCase("es"),
            is_active:true,created_at:"2026-12-13T00:00:00Z"
          };
          data.participants.push(result);
        }

      }else if(name==="update_own_student_profile"){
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
      }else if(name==="activate_proposal"){
        if(!["owner","coowner","admin"].includes(role)||!defaultPermissionsForRole(role).includes("proposals:activate")){
          await fail("Insufficient permissions to activate proposals.");return;
        }
        result=(data.proposals||[]).find(row=>row.id===body.p_proposal_id);
        if(!result||["open","closed"].includes(result.status)||
           (role!=="owner"&&result.created_by!==userId)||
           !(data.options||[]).some(option=>option.proposal_id===body.p_proposal_id)){
          await fail("Proposal cannot be activated.",409);return;
        }
        Object.assign(result,{status:"approved",submitted_at:result.submitted_at||"2026-01-05T12:00:00Z",reviewed_at:null,reviewed_by:null,review_note:null});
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
      publicProposalRequests+=1;
      if(publicProposalFailureGate&&!publicProposalFailureGate.allowSuccess){
        publicProposalFailureRequests+=1;
        if(publicProposalFailureDelayMs>0) await page.waitForTimeout(publicProposalFailureDelayMs);
        await route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({message:"Respuesta temporalmente no disponible."})});
        return;
      }
      publicProposalSuccessRequests+=1;
      if(publicProposalSuccessDelayMs>0) await page.waitForTimeout(publicProposalSuccessDelayMs);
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
      if(table==="user_roles"){
        roleLookupRequests+=1;
        if(roleLookupGate) await roleLookupGate;
        else if(roleLookupDelayMs>0) await page.waitForTimeout(roleLookupDelayMs);
      }
      const filteredRows=filterRowsByPostgrestParams(rows,url);
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(filteredRows)});return;
    }
    await route.fulfill({status:404,contentType:"application/json",body:JSON.stringify({code:"mock_endpoint_not_allowlisted"})});
  });
  await page.route("**/auth/v1/**",async route=>{
    const request=route.request();
    requests.push({method:request.method(),path:new URL(request.url()).pathname,intercepted:true});
    await route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({code:"mock_auth_unavailable",message:"Synthetic test auth is not configured."})});
  });
  return {requests,rpcCalls,storageUploads,storageDeletes,voteInserts,data,get publicProposalRequests(){return publicProposalRequests;},get publicProposalFailureRequests(){return publicProposalFailureRequests;},get publicProposalSuccessRequests(){return publicProposalSuccessRequests;},get roleLookupRequests(){return roleLookupRequests;}};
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
