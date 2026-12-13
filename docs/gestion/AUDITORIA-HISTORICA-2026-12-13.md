# P.P.S — Matriz de auditoría histórica y funcional

**Fecha:** 13/12/2026  
**Repositorio:** rc3dl/P.P.S  
**Rama:** main  
**SHA base de esta revisión:** 1832178e2d5fb4c649d418d92d0923b1785173f1  
**Supabase:** proyecto PPS, Ref arkojjyaqufiztrycksl (US East).  
**Publicación:** no autorizada para el candidato actual.

## Criterio de estado

- **COMPLETADO Y VERIFICADO:** implementación más prueba/evidencia que corresponde al cambio.
- **IMPLEMENTADO, NO VERIFICADO:** cambio presente, falta ejecutar/revisar la evidencia actual.
- **PARCIAL:** una parte está resuelta; quedan dependencias.
- **PENDIENTE:** no está resuelto.
- **BLOQUEADO:** requiere una dependencia externa o evidencia que no existe.

## Matriz

| Requisito / tarea histórica | Estado real | Evidencia comprobada | Trabajo pendiente |
|---|---|---|---|
| Acceso estudiantil en primer viewport de 320 px | **COMPLETADO Y VERIFICADO** | El test E2E de accesibilidad pasó en #445. El formulario fue ordenado antes del texto de campaña en móvil. | Mantener la prueba en auditorías futuras. |
| Grid del hub de votaciones en tablet | **COMPLETADO Y VERIFICADO** | El test tablet de navegación, las anchuras y la tarjeta central pasaron en #445. | Conservar el chequeo de márgenes laterales añadido después de #445; #454 debe ejecutarlo. |
| Separación de acciones del perfil | **COMPLETADO Y VERIFICADO** | La suite E2E de #445 completó los flujos de perfil y cobertura por roles. | Sin acción adicional conocida. |
| Directorio de 500+ participantes | **COMPLETADO Y VERIFICADO (funcionalidad base)** | RPC paginada; transacción real con 520 filas sintéticas, ejecutada bajo SET ROLE authenticated; páginas 50/50/20, sin solapamiento, orden A–Y con Ñ, filtros, búsqueda con y sin acento, page size 101 rechazado y acceso Student denegado. ROLLBACK confirmado sin filas sintéticas persistidas. El E2E de 520 filas pasó en #445. | La última revisión de la toolbar y navegación tablet debe pasar en #454. |
| Filtros, ordenamiento, tamaño de página y exportación del directorio | **COMPLETADO Y VERIFICADO (base)** | E2E de #445 pasó búsqueda, filtro compuesto, sort, page size 100 y exportación de 520 filas. | Revalidar tras los ajustes posteriores en #454. |
| Importación CSV y prevención de duplicados | **COMPLETADO Y VERIFICADO** | E2E de #445 cubrió vista previa y rechazo de correo duplicado. | Revalidar tras cambios de directorio si #454 lo requiere. |
| Roles Owner / Co-owner / Admin / Student | **COMPLETADO Y VERIFICADO (flujos cubiertos)** | E2E por roles y cinco clases de viewport pasó en #445; RPC del directorio niega Student. | Repetir geometría de navegación superior tablet incorporada después de #445 en #454. |
| Registro de estudiante sin aprobación manual | **IMPLEMENTADO, NO VERIFICADO EN LA ÚLTIMA EJECUCIÓN** | RPC register_student_participant exige sesión autenticada, rol Student, correo verificado, cuatro campos y grupo permitido; crea registro activo o enlaza fila histórica sin sobrescribir valores no vacíos. Se añadió E2E de autoconsulta para cuenta sin participante. | El nuevo E2E debe pasar en #454. Hay 3 cuentas Student sin participante; no tienen solicitud de registro ni metadatos suficientes para inferir nombres/grupos. Deben completar el formulario ellos mismos. |
| Campos de nombre separados y grupo A–Y incluyendo Ñ | **COMPLETADO Y VERIFICADO (flujos existentes)** | Utilidades y E2E de perfil en #445; registro valida los cuatro campos y catálogo A–Y/Ñ. | Revalidar nuevo flujo de cuenta sin participante en #454. |
| Voto sin comentario y con comentario opcional | **COMPLETADO Y VERIFICADO** | E2E de #445 cubrió ambos flujos y el conflicto de voto duplicado. | Sin acción adicional conocida. |
| Revisión de votos y separación de permisos | **COMPLETADO Y VERIFICADO (pruebas de flujo/contrato)** | E2E Owner review y contratos de seguridad pasaron en #445; migración de voto requiere Student activo. | Sin acción adicional conocida, salvo mantener tests. |
| Ciclo de propuestas: borrador, revisión y apertura/publicación | **COMPLETADO Y VERIFICADO (flujos base)** | E2E de #445 cubrió guardar borrador, envío a revisión, aprobación Owner y apertura. | La nueva señalización de propuesta vencida requiere E2E #454. |
| Propuesta abierta cuyo plazo ya venció | **IMPLEMENTADO, NO VERIFICADO** | Lectura de producción confirmó una propuesta con ends_at 13/12/2026 11:32 a. m. hora de Panamá; no hay votos. El frontend ahora la distingue como “Vencida · pendiente de cierre”, la excluye de “Votaciones activas” y mantiene acción explícita de cierre Owner-only. | E2E sintético de estado vencido debe pasar en #454. No se mutó el estado real ni se publicaron resultados. |
| Seguridad del directorio administrativo | **COMPLETADO Y VERIFICADO (contrato/manual)** | RPC usa SECURITY INVOKER, search_path vacío, roles revisados en servidor, grants revocados a anon/public, autenticado conserva SELECT sujeto a RLS. Contrato SQL ejecutado sobre el esquema real. | Revalidación CI #454. |
| Privilegios excesivos de tablas y guard Student para voto | **COMPLETADO Y VERIFICADO** | Migraciones aplicadas; contratos de seguridad pasaron #445. | Sin acción adicional conocida. |
| Contraste del hub, arte móvil, hover y márgenes tablet | **IMPLEMENTADO, NO VERIFICADO EN LA ÚLTIMA EJECUCIÓN** | Skill visual identificó contraste 4.3:1, arte libre recortado, márgenes tablet irregulares y hover excesivo. Se corrigieron tokens, overflow, sweep y elevación; se añadieron regresiones E2E. | Inspeccionar capturas nuevas y completar #454. |
| Layout superior del panel admin a 768 px | **IMPLEMENTADO, NO VERIFICADO EN LA ÚLTIMA EJECUCIÓN** | Captura #445 mostró sidebar vertical defectuoso; CSS final cambia a navegación superior completa de tres columnas y E2E verifica geometría para Owner/Admin/Co-owner. | Inspeccionar capturas y pasar #454. |
| Datos de 3 cuentas Student sin participante | **BLOQUEADO POR FALTA DE EVIDENCIA DE IDENTIDAD** | Consulta de producción: 3 sin participante, cero solicitudes asociadas y Auth metadata sin nombres/grupo. | No crear perfiles con datos inventados; el propio estudiante debe completar registro. |
| Participante con grupo histórico 12 | **BLOQUEADO POR VALOR AMBIGUO** | La solicitud aprobada coincidente repite exactamente 12; no proporciona sección verificable. | Conservar el valor y pedir fuente institucional fiable; no asignar letra por inferencia. |
| Protección contra contraseñas filtradas | **BLOQUEADO POR PLAN** | Linter Supabase mantiene únicamente esta advertencia; proyecto está en Free. La función requiere plan superior. | Requiere upgrade/acción de propietario fuera del código. |
| OAuth redirect allowlist / Site URL | **PENDIENTE DE VERIFICACIÓN EXTERNA** | El conector confirma identidades Google, no los valores completos de URL de redirección configurados en Dashboard. | Verificar Site URL, Additional Redirect URLs y callback OAuth en Dashboard Supabase/Google. |
| Historial de migraciones completo en Git | **PARCIAL** | Se han alineado migraciones recientes con versiones remotas; las migraciones iniciales siguen existiendo en remoto y no todas tienen archivo versionado en Git. | Recuperar los SQL originales desde historia/evidencia; no fabricar baseline ni archivos vacíos. |
| Publicación | **PENDIENTE / NO AUTORIZADA** | Ningún despliegue se ejecutó. #445 candidato no incluye commits posteriores. | Generar y verificar candidato exacto tras #454 y revisión visual; solicitar aprobación explícita para ese SHA/artefacto. |

## Evidencia de ejecuciones

- **#445**, SHA b771993cce21a6f427cd394a29b43b566bd587ae: completa y verde; app-quality 42 passed, 0 failed; security, Skills integrity/probes, KGE, Graph Explorer, candidate-validation y finalize-review pasaron. No es el candidato actual porque hubo commits después.
- **#447**, cancelada al llegar nuevos commits; no se considera evidencia de aprobación ni de fallo.
- **#454**, SHA 1832178e2d5fb4c649d418d92d0923b1785173f1: en curso al actualizar esta matriz. Security-contracts, Skills integrity, KGE y Graph Explorer completaron o estaban concluyendo; app-quality ejecutaba Chromium. Sintaxis #207 terminó con éxito.
- Los commits que añaden E2E de estado de propuesta vencida y autoconsulta de estudiante aún requieren la conclusión de #454.

## Salvaguardas de datos

No se modificaron filas de estudiantes, perfiles, grupos ni votos durante esta revisión. Las 520 filas de volumen se insertaron dentro de una transacción y se revirtieron; la consulta posterior confirmó cero filas de prueba persistidas. No se modificó el estado de la propuesta real vencida.
