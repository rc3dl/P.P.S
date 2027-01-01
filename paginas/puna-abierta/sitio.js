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
  accl.addEventListener("submit",event=>{
   event.preventDefault();
   const arrival=$('input[name="arrival"]:checked',accl)?.value;
   const symptoms=$('input[name="symptoms"]:checked',accl)?.value;
   const panel=$("#accl-result");
   if(!arrival||!symptoms||!panel)return;
   let title="La ausencia de síntomas no confirma aclimatación";
   let message="Revisa la altitud a la que dormirás y el itinerario. Consulta a un profesional sanitario antes de elegir una caminata de altura.";
   if(symptoms==="yes"){
    title="No sigas ascendiendo";
    message="Dolor de cabeza junto con náuseas, mareo o cansancio inusual puede indicar mal de altura. No hagas la caminata ni aumentes la altitud; busca evaluación médica. Confusión, dificultad para caminar, somnolencia marcada o falta de aire en reposo requieren descenso urgente y asistencia de emergencia.";
   }else if(arrival==="yes"){
    title="Aplaza la caminata exigente";
    message="Llegaste hace poco desde una zona más baja y Huaraz está alrededor de 3.052 m. No programes una ruta alta para mañana. Mantén actividad suave durante las primeras 48 horas y pide consejo médico para planificar la aclimatación.";
   }
   panel.innerHTML="<strong></strong><p></p>";
   $("strong",panel).textContent=title;
   $("p",panel).textContent=message;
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
   currentMessage=[
    "Hola, Puna Abierta. Quisiera consultar disponibilidad para:",
    "Ruta: "+route.nombre+" ("+route.dias+").",
    "Fecha que tengo en mente: "+dateLabel+".",
    "Grupo: "+people+" personas.",
    "Precio publicado: "+route.precio+".",
    "Adelanto del 30 %: "+route.deposito+".",
    "¿La tarifa es por persona o por grupo?",
    "¿Me confirman el acceso y la autorización del circuito, la hora y el punto de salida, y el guía asignado?"
   ].join("\n");
   message.value=currentMessage;
   result.innerHTML="<strong></strong><p></p>";
   $("strong",result).textContent="Adelanto indicado: "+route.deposito;
   $("p",result).textContent="Es el 30 % de la tarifa publicada. La unidad de cobro se confirma al responder la agencia.";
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