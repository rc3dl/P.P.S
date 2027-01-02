const $=(s,root=document)=>root.querySelector(s);
document.addEventListener("DOMContentLoaded",()=>{
 const menu=$(".menu-toggle"),nav=$("#main-nav");
 if(menu&&nav){
  menu.addEventListener("click",()=>{
   const open=menu.getAttribute("aria-expanded")==="true";
   menu.setAttribute("aria-expanded",String(!open));
   menu.setAttribute("aria-label",open?"Abrir menú":"Cerrar menú");
   nav.classList.toggle("is-open",!open);
  });
  nav.addEventListener("click",event=>{
   if(event.target.closest("a")){
    menu.setAttribute("aria-expanded","false");
    menu.setAttribute("aria-label","Abrir menú");
    nav.classList.remove("is-open");
   }
  });
 }
 const filter=$("#filter-days");
 if(filter){
  const cards=[...document.querySelectorAll("[data-route-days]")];
  const count=$("#filter-count");
  const apply=()=>{
   let visible=0;
   cards.forEach(card=>{
    const days=Number(card.dataset.routeDays),choice=filter.value;
    const show=choice==="all"||(choice==="1"&&days===1)||(choice==="3-4"&&(days===3||days===4))||(choice==="8"&&days===8);
    card.hidden=!show;
    if(show)visible++;
   });
   if(count)count.textContent=visible+(visible===1?" ruta":" rutas");
  };
  filter.addEventListener("change",apply);
  apply();
 }
 const accl=$("#accl-form");
 if(accl){
  let acclRoutes=[];
  try{acclRoutes=JSON.parse($("#accl-routes-data")?.textContent||"[]");}
  catch(error){console.error("No se pudieron leer las rutas para la aclimatación.",error);}
  accl.addEventListener("submit",event=>{
   event.preventDefault();
   const nightsInput=$("#accl-nights",accl);
   const nights=Number(nightsInput?.value);
   const symptoms=$('input[name="symptoms"]:checked',accl)?.value;
   const panel=$("#accl-result");
   const list=$("#accl-routes-list");
   if(!Number.isInteger(nights)||nights<0||nights>30||!symptoms||!panel||!list){
    if(nightsInput)nightsInput.setAttribute("aria-invalid","true");
    return;
   }
   nightsInput.removeAttribute("aria-invalid");
   let title="Opciones para consultar";
   let message="Estas opciones son una orientación prudente, no una autorización médica. El número de noches por sí solo no confirma aclimatación.";
   let candidateSlugs=[];
   if(symptoms==="yes"){
    title="No hagas una salida de altura ahora";
    message="No sigas ascendiendo ni hagas trekking de altura con esos síntomas. Descansa sin subir más y busca evaluación médica. Confusión, pérdida de coordinación, dificultad para caminar o falta de aire en reposo requieren descenso urgente y asistencia de emergencia.";
   }else if(nights<2){
    title="Todavía no te recomendamos una ruta";
    message="Con menos de dos noches en Huaraz, dedica las primeras 48 horas a actividad suave. No programes una caminata por encima de 4.000 m al día siguiente de llegar desde una zona baja.";
   }else if(nights<4){
    title="Empieza consultando por la salida más corta";
    message="Pastoruri tiene un circuito a pie más corto, pero supera los 4.100 m: sigue siendo una salida de alta montaña. Valórala solo si continúas sin síntomas, con guía y condiciones confirmadas.";
    candidateSlugs=["nevado-pastoruri"];
   }else if(nights<6){
    title="Puedes consultar dos salidas de un día";
    message="Con cuatro o cinco noches, y si sigues sin síntomas, puedes consultar primero Pastoruri y después Churup. Churup incluye un tramo final de roca y llega a 4.450 m; no es una caminata suave.";
    candidateSlugs=["nevado-pastoruri","laguna-churup"];
   }else{
    title="Puedes consultar las tres salidas de un día";
    message="Con seis noches o más y sin síntomas, puedes valorar con el guía las tres excursiones de un día. Laguna 69 es la más larga y exigente por su ascenso; no conviertas este resultado en una garantía de seguridad.";
    candidateSlugs=["nevado-pastoruri","laguna-churup","laguna-69"];
   }
   panel.innerHTML="<strong></strong><p></p><div id=\"accl-routes-list\"></div>";
   $("#accl-result strong").textContent=title;
   $("#accl-result p").textContent=message;
   const freshList=$("#accl-routes-list");
   const descriptions={
    "nevado-pastoruri":"Circuito corto a pie, pero por encima de 4.100 m.",
    "laguna-churup":"Subida a 4.450 m y tramo final de roca.",
    "laguna-69":"13,2 km ida y vuelta y unos 800 m de ascenso hasta 4.604 m."
   };
   if(symptoms==="yes"||nights<2){
    const note=document.createElement("p");
    note.className="route-caution";
    note.textContent="Por ahora, ninguna ruta de esta web queda recomendada por este chequeo.";
    freshList.append(note);
   }else{
    candidateSlugs.forEach(slug=>{
     const route=acclRoutes.find(item=>item.slug===slug);
     if(!route)return;
     const card=document.createElement("article");
     card.className="accl-route-option";
     const link=document.createElement("a");
     link.href="ruta-"+route.slug+".html";
     link.textContent=route.nombre+" · "+route.dias;
     const meta=document.createElement("span");
     meta.textContent=route.altitud+" · "+route.dificultad;
     const detail=document.createElement("p");
     detail.textContent=descriptions[slug]||route.detalle;
     card.append(link,meta,detail);
     freshList.append(card);
    });
   }
   const multi=acclRoutes.filter(route=>Number(route.dias_num)>1);
   if(multi.length){
    const note=document.createElement("p");
    note.className="route-caution";
    note.textContent="Las travesías de varios días (Santa Cruz, Quilcayhuanca–Cojup y Huayhuash) no se habilitan por contar noches en Huaraz: sus campamentos superan los 3.800 m y necesitan un plan de ascenso y descanso específico.";
    freshList.append(note);
   }
   panel.focus();
  });
 }
 const booking=$("#booking-form");
 if(booking){
  let routes=[];
  try{routes=JSON.parse($("#routes-data")?.textContent||"[]");}
  catch(error){console.error("No se pudo leer la lista de rutas.",error);}
  let currentMessage="";
  const select=$("#booking-route");
  const group=$("#booking-group");
  const date=$("#booking-date");
  const message=$("#booking-message");
  const result=$("#booking-result");
  const copy=$("#copy-message");
  const status=$("#copy-status");
  const routeParam=new URLSearchParams(window.location.search).get("ruta");
  if(routeParam&&select&&routes.some(route=>route.slug===routeParam))select.value=routeParam;
  const money=value=>"S/ "+new Intl.NumberFormat("es-PE",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value).replace(/,/g,".");
  const updatePricePreview=()=>{
   const route=routes.find(item=>item.slug===select.value);
   const people=Number(group.value);
   if(!route||!Number.isInteger(people)||people<4||people>10){
    result.innerHTML="<strong></strong><p></p>";
    $("strong",result).textContent="Precio por persona";
    $("p",result).textContent="Indica un grupo de 4 a 10 personas para ver el total y el adelanto.";
    return;
   }
   const perPerson=Number(route.precio_num);
   const advancePerPerson=Number(route.deposito_num);
   if(!Number.isFinite(perPerson)||!Number.isFinite(advancePerPerson))return;
   const total=perPerson*people;
   const advance=advancePerPerson*people;
   result.innerHTML="<strong></strong><p></p>";
   $("strong",result).textContent="Precio: "+money(perPerson)+" por persona";
   $("p",result).textContent="Total para "+people+" personas: "+money(total)+". Adelanto del 30 %: "+money(advance)+".";
  };
  select?.addEventListener("change",updatePricePreview);
  group?.addEventListener("input",updatePricePreview);
  updatePricePreview();
  booking.addEventListener("submit",event=>{
   event.preventDefault();
   const route=routes.find(item=>item.slug===select.value);
   const people=Number(group.value);
   if(!route||!Number.isInteger(people)||people<4||people>10){
    if(status)status.textContent="El grupo debe tener entre 4 y 10 personas.";
    return;
   }
   const dateLabel=date.value
    ?new Intl.DateTimeFormat("es-PE",{dateStyle:"long"}).format(new Date(date.value+"T12:00:00"))
    :"por definir";
   const perPerson=Number(route.precio_num);
   const advancePerPerson=Number(route.deposito_num);
   if(!Number.isFinite(perPerson)||!Number.isFinite(advancePerPerson)){
    if(status)status.textContent="No se pudo calcular el precio. Consulta el detalle de la ruta.";
    return;
   }
   const groupTotal=perPerson*people;
   const groupAdvance=advancePerPerson*people;
   currentMessage=[
    "Hola, Puna Abierta. Quisiera consultar disponibilidad para:",
    "Ruta: "+route.nombre+" ("+route.dias+").",
    "Fecha que tengo en mente: "+dateLabel+".",
    "Grupo: "+people+" personas.",
    "Precio por persona: "+route.precio+".",
    "Total estimado del grupo: "+money(groupTotal)+".",
    "Adelanto del 30 % por persona: "+route.deposito+".",
    "Adelanto total del grupo: "+money(groupAdvance)+".",
    "¿Me confirman el acceso y la autorización del circuito, la hora y el punto de salida, y el guía asignado?"
   ].join("\n");
   message.value=currentMessage;
   result.innerHTML="<strong></strong><p></p>";
   $("strong",result).textContent="Total para "+people+" personas: "+money(groupTotal);
   $("p",result).textContent="Precio por persona: "+money(perPerson)+". Adelanto por persona: "+money(advancePerPerson)+". Adelanto total del grupo: "+money(groupAdvance)+".";
   copy.disabled=false;
   if(status)status.textContent="Mensaje preparado. Cópialo para enviarlo por WhatsApp.";
  });
  copy?.addEventListener("click",async()=>{
   if(!currentMessage)return;
   try{
    await navigator.clipboard.writeText(currentMessage);
    if(status)status.textContent="Mensaje copiado.";
   }catch(error){
    message.focus();
    message.select();
    if(status)status.textContent="El texto está seleccionado para copiarlo manualmente.";
   }
  });
 }
});

document.addEventListener("DOMContentLoaded",()=>{
 const profile=document.querySelector(".elevation-profile");
 if(!profile)return;
 const slider=profile.querySelector("#profile-slider");
 const source=profile.querySelector("#profile-data");
 if(!slider||!source)return;
 let days=[];
 try{days=JSON.parse(source.textContent||"[]");}
 catch(error){console.error("No se pudo leer el perfil de altura.",error);return;}
 if(!Array.isArray(days)||!days.length)return;
 const markers=[...profile.querySelectorAll("[data-profile-index]")];
 const dayLabel=profile.querySelector("#profile-day");
 const place=profile.querySelector("#profile-place");
 const altitude=profile.querySelector("#profile-altitude");
 const sleep=profile.querySelector("#profile-sleep");
 const render=(rawIndex)=>{
  const index=Math.max(0,Math.min(days.length-1,Number(rawIndex)||0));
  const point=days[index];
  slider.value=String(index);
  slider.setAttribute("aria-valuetext",`Día ${point.dia}: ${point.lugar}, ${point.altitud_text}`);
  if(dayLabel)dayLabel.textContent=`Día ${point.dia} de ${days.length}`;
  if(place)place.textContent=point.lugar;
  if(altitude)altitude.textContent=point.altitud_text;
  if(sleep)sleep.textContent=point.pernocta;
  markers.forEach((marker,i)=>{
   const active=i===index;
   marker.classList.toggle("is-active",active);
   marker.setAttribute("aria-pressed",String(active));
  });
 };
 slider.addEventListener("input",()=>render(slider.value));
 markers.forEach(marker=>{
  const index=Number(marker.dataset.profileIndex);
  marker.addEventListener("click",()=>render(index));
  marker.addEventListener("keydown",event=>{
   if(event.key==="Enter"||event.key===" "){event.preventDefault();render(index);}
   if(event.key==="ArrowRight"||event.key==="ArrowDown"){event.preventDefault();render(Math.min(days.length-1,index+1));}
   if(event.key==="ArrowLeft"||event.key==="ArrowUp"){event.preventDefault();render(Math.max(0,index-1));}
  });
 });
 render(0);
});


document.addEventListener("DOMContentLoaded",()=>{
 const dialog=document.querySelector("#photo-lightbox");
 const image=dialog?.querySelector("#photo-lightbox-image");
 const caption=dialog?.querySelector("#photo-lightbox-caption");
 if(!dialog||!image||typeof dialog.showModal!=="function")return;
 document.querySelectorAll(".lightbox-trigger").forEach(link=>{
  link.addEventListener("click",event=>{
   if(!link.href)return;
   event.preventDefault();
   const thumbnail=link.querySelector("img");
   image.src=link.href;
   image.alt=thumbnail?.alt||"Fotografía de la ruta";
   if(caption)caption.textContent=link.dataset.lightboxLabel||image.alt;
   dialog.showModal();
  });
 });
 dialog.querySelector("[data-lightbox-close]")?.addEventListener("click",()=>dialog.close());
 dialog.addEventListener("click",event=>{
  if(event.target===dialog)dialog.close();
 });
 dialog.addEventListener("close",()=>{
  image.removeAttribute("src");
  if(caption)caption.textContent="";
 });
});
