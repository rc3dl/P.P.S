// Pure scenario registry: safe to import in Node-only integrity jobs.
export const layoutShiftScenarios=[
  {id:"guest-home",role:"guest",hash:"#inicio",viewports:[390,1440]},
  {id:"guest-voting",role:"guest",hash:"#votaciones/prenda",viewports:[390,1440]},
  {id:"guest-voting-welcome-seen",role:"guest",hash:"#votaciones/prenda",viewports:[390],welcomeSeen:true},
  {id:"guest-results",role:"guest",hash:"#resultados/prenda",viewports:[390,1440]},
  {id:"guest-admin-gateway",role:"guest",hash:"#admin",viewports:[390]},
  {id:"student-voting",role:"student",hash:"#votaciones/prenda",viewports:[390]},
  {id:"owner-overview",role:"owner",hash:"#admin",viewports:[390,1440]},
  // Repeat authenticated and guest admin cold navigations after the welcome
  // screen has already been seen in this tab. This exposes shifts previously
  // occluded by the first-visit welcome overlay.
  {id:"guest-admin-gateway-welcome-seen",role:"guest",hash:"#admin",viewports:[390],welcomeSeen:true},
  {id:"owner-overview-welcome-seen",role:"owner",hash:"#admin",viewports:[390,1440],welcomeSeen:true}
];
