# P.P.S. — Registro de implementación funcional

## Proyecto y protección de datos

La URL de Supabase configurada por la aplicación identifica el proyecto P.P.S. arkoj jyaqufiztrycksl. Es producción y se ha mantenido en solo lectura. No existe todavía una rama de pruebas de P.P.S. conectada y autorizada para validación real.

## Cambios preparados en main

- Perfil propio de estudiante: nombres, apellidos y grupo mediante RPC dedicada; no permite cambiar correo, rol, identificadores, grado ni votos.
- Edición de participantes por Owner, Admin y Co-owner: nombres, apellidos, grado y grupo. El correo queda solo lectura. Solo Owner cambia el estado activo.
- Lista Grupo → Nombre con orden español y Ñ; filtro por grupo y CSV con neutralización de fórmulas.
- Propuestas: guardado explícito como borrador, vista previa, envío a revisión, decisiones de Owner y apertura/cierre por Owner.
- Creación de propuesta y opción inicial mediante RPC atómica.
- Tutorial de Co-owner en primer inicio, persistente por usuario en el navegador y reabrible desde Ayuda.

## Migración pendiente de validar

supabase/migrations/20261212212500_profiles_and_proposal_review_workflow.sql crea la columna académica, metadatos de revisión, límite de Admin institucional y las RPC con comprobaciones de rol. El contrato de verificación asociado está en supabase/tests/20261212212500_profiles_proposals_contract.sql.

No se ha aplicado a producción. Requiere primero una rama Preview de P.P.S. y pruebas de RLS/RPC/Storage. La cotización obtenida para crear la rama es US$0.01344/hora más consumo adicional; falta el consentimiento del usuario.

## Limitaciones externas

- El proyecto P.P.S. de producción refleja 12 migraciones aplicadas, mientras que la carpeta local no contiene todas las migraciones de ese ledger. No se debe sincronizar esa historia por conjetura.
- No se conoce todavía el correo que corresponde a la cuenta institucional 2027 PPS Prom; no se ha promovido ni invitado a ninguna cuenta.
- La integración GitHub devuelve vacío para rulesets, 403 para la protección clásica de main y no permite consultar el Environment github-pages. No se ha configurado ni verificado un revisor obligatorio.
- Deploy permanece deshabilitado hasta que se pueda verificar la protección del Environment y validar el backend de pruebas.
