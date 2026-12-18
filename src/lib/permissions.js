export const STAFF_PERMISSION_GROUPS = Object.freeze([
  {
    id: "panel",
    label: "Panel y navegación",
    description: "Acceso a las áreas administrativas.",
    permissions: [
      { key: "dashboard:read", label: "Ver el panel general", description: "Consultar el resumen administrativo.", defaults: { coowner: true, admin: true } },
    ],
  },
  {
    id: "participants",
    label: "Participantes",
    description: "Acciones sobre el directorio escolar.",
    permissions: [
      { key: "participants:read", label: "Ver el directorio", description: "Buscar, filtrar y consultar participantes.", defaults: { coowner: true, admin: true } },
      { key: "participants:create", label: "Crear participantes", description: "Añadir un registro individual.", defaults: { coowner: true, admin: true } },
      { key: "participants:import", label: "Importar participantes", description: "Cargar registros mediante CSV.", defaults: { coowner: true, admin: true } },
      { key: "participants:update:operational", label: "Editar datos de participantes", description: "Corregir nombres, apellidos, grado y grupo.", defaults: { coowner: true, admin: true } },
      { key: "participants:update:any", label: "Editar cualquier ficha del directorio", description: "Conceder edición transversal de cualquier registro, además de las fichas asignadas a la cuenta.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "participants:activate", label: "Activar o desactivar participantes", description: "Habilitar o suspender el acceso escolar.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "participants:delete", label: "Eliminar participantes", description: "Eliminar registros del directorio.", defaults: { coowner: false, admin: false }, dangerous: true },
      { key: "participants:export", label: "Exportar el directorio", description: "Descargar el padrón completo en Excel o PDF.", defaults: { coowner: true, admin: true } },
    ],
  },
  {
    id: "proposals",
    label: "Propuestas",
    description: "Creación, edición y ciclo de publicación.",
    permissions: [
      { key: "proposals:read:any", label: "Ver todas las propuestas", description: "Consultar propuestas creadas por otros miembros del equipo.", defaults: { coowner: false, admin: false } },
      { key: "proposals:read:own", label: "Ver propuestas propias y publicadas", description: "Consultar propuestas propias y las que ya están abiertas o publicadas.", defaults: { coowner: true, admin: true } },
      { key: "proposals:create", label: "Crear propuestas", description: "Crear propuestas de Prenda, Nombre e Ideas libres.", defaults: { coowner: true, admin: true } },
      { key: "proposals:update:own", label: "Editar propuestas propias", description: "Editar las propuestas que creó la propia cuenta.", defaults: { coowner: true, admin: true } },
      { key: "proposals:update:any", label: "Editar propuestas de cualquier autor", description: "Editar propuestas de otros miembros antes de abrir la votación.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "proposals:edit:live", label: "Editar propuestas con votación abierta o cerrada", description: "Permite cambiar fichas incluso después de iniciar el proceso electoral.", defaults: { coowner: false, admin: false }, dangerous: true },
      { key: "proposals:activate", label: "Habilitar propuestas sin aprobación", description: "Preparar propuestas para que Owner decida cuándo abrirlas.", defaults: { coowner: true, admin: true } },
      { key: "proposals:open", label: "Abrir votaciones", description: "Hacer visible una propuesta y aceptar votos.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "proposals:close", label: "Cerrar votaciones", description: "Detener la recepción de votos.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "proposals:delete:any", label: "Eliminar propuestas sin votos", description: "Eliminar propuestas sin participación registrada. El historial con votos queda protegido.", defaults: { coowner: false, admin: false }, dangerous: true },
      { key: "proposals:publish", label: "Publicar u ocultar resultados", description: "Controlar la visibilidad pública de resultados ya cerrados.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "proposals:export", label: "Exportar propuestas", description: "Descargar el catálogo de propuestas en Excel o PDF.", defaults: { coowner: true, admin: true } },
    ],
  },
  {
    id: "images",
    label: "Imágenes de propuestas",
    description: "Archivos de referencia almacenados en Supabase.",
    permissions: [
      { key: "proposals:images:upload", label: "Subir imágenes", description: "Adjuntar imágenes a propuestas propias.", defaults: { coowner: true, admin: true } },
      { key: "proposals:images:delete:own", label: "Eliminar imágenes propias", description: "Reemplazar y retirar imágenes de la propia cuenta.", defaults: { coowner: true, admin: true } },
      { key: "proposals:images:delete:any", label: "Eliminar imágenes de cualquier cuenta", description: "Retirar archivos de propuestas de otros miembros.", defaults: { coowner: false, admin: false }, sensitive: true },
    ],
  },
  {
    id: "voting",
    label: "Votos y revisión electoral",
    description: "Acceso al registro privado y decisiones sobre votos.",
    permissions: [
      { key: "voting:read", label: "Consultar todos los votos", description: "Ver votos, estados y comentarios privados.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "voting:review", label: "Aprobar o rechazar votos", description: "Decidir qué votos entran en el recuento oficial.", defaults: { coowner: false, admin: false }, dangerous: true },
      { key: "voting:delete", label: "Anular votos", description: "Eliminar un voto y actualizar el recuento.", defaults: { coowner: false, admin: false }, dangerous: true },
      { key: "voting:export", label: "Exportar el historial de votos", description: "Descargar el historial completo de votos, comentarios y estados de revisión en Excel o PDF.", defaults: { coowner: false, admin: false }, dangerous: true },
    ],
  },
  {
    id: "results",
    label: "Resultados y estadísticas",
    description: "Supervisión interna y exportaciones.",
    permissions: [
      { key: "results:read", label: "Ver estadísticas internas", description: "Consultar métricas no publicadas y estadísticas del proceso.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "results:manage", label: "Gestionar el panel de resultados", description: "Consultar el resumen electoral interno y sus indicadores.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "results:export", label: "Exportar resultados", description: "Descargar informes internos de resultados.", defaults: { coowner: false, admin: false }, sensitive: true },
    ],
  },
  {
    id: "team",
    label: "Equipo e invitaciones",
    description: "Administración del acceso de otras cuentas, sin poder crear otro Owner.",
    permissions: [
      { key: "invites:read", label: "Ver invitaciones", description: "Consultar invitaciones y sus estados.", defaults: { coowner: true, admin: false } },
      { key: "invites:create:admin", label: "Invitar al Admin institucional", description: "Crear una invitación para la plaza Admin, respetando que solo existe una.", defaults: { coowner: true, admin: false }, sensitive: true },
      { key: "invites:create:coowner", label: "Invitar Co-owner", description: "Crear invitaciones para otras cuentas Co-owner.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "invites:cancel", label: "Cancelar invitaciones", description: "Cancelar invitaciones que todavía no han sido reclamadas.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "invites:manage", label: "Administrar invitaciones", description: "Cambiar los datos de invitaciones existentes.", defaults: { coowner: false, admin: false }, dangerous: true },
      { key: "roles:manage", label: "Cambiar roles de otras cuentas", description: "Asignar Admin, Co-owner o Estudiante. Nunca permite asignar ni modificar Owner.", defaults: { coowner: false, admin: false }, dangerous: true },
    ],
  },
  {
    id: "audit",
    label: "Auditoría",
    description: "Trazabilidad de actividad administrativa.",
    permissions: [
      { key: "audit:read", label: "Consultar el historial de actividad", description: "Ver quién hizo cambios y cuándo.", defaults: { coowner: false, admin: false }, sensitive: true },
      { key: "audit:export", label: "Exportar el historial de actividad", description: "Descargar el registro administrativo completo en Excel o PDF.", defaults: { coowner: false, admin: false }, sensitive: true },
    ],
  },
]);

export const STAFF_PERMISSION_CATALOG = Object.freeze(
  STAFF_PERMISSION_GROUPS.flatMap((group) => group.permissions),
);
export const STAFF_PERMISSION_KEYS = Object.freeze(
  STAFF_PERMISSION_CATALOG.map((permission) => permission.key),
);

export function defaultPermissionsForRole(role) {
  if (role === "owner") return [...STAFF_PERMISSION_KEYS, "permissions:manage", "roles:manage:owner"];
  if (role === "student") return ["profile:read:own", "profile:update:own", "votes:create"];
  return STAFF_PERMISSION_CATALOG
    .filter((permission) => permission.defaults?.[role] === true)
    .map((permission) => permission.key);
}

export const ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze([...defaultPermissionsForRole("owner")]),
  coowner: Object.freeze(defaultPermissionsForRole("coowner")),
  admin: Object.freeze(defaultPermissionsForRole("admin")),
  student: Object.freeze(defaultPermissionsForRole("student")),
});

export function can(role, capability, effectivePermissions = null) {
  if (role === "owner") return true;
  if (Array.isArray(effectivePermissions)) return effectivePermissions.includes(capability);
  return ROLE_PERMISSIONS[role]?.includes(capability) ?? false;
}

export function canEditParticipant(role, field, effectivePermissions = null) {
  if (role === "owner") return [
    "first_name", "second_name", "last_name", "second_last_name",
    "academic_year", "group_name", "is_active",
  ].includes(field);
  if (field === "is_active") return can(role, "participants:activate", effectivePermissions);
  return (
    can(role, "participants:update:operational", effectivePermissions) ||
    can(role, "participants:update:any", effectivePermissions)
  );
}
