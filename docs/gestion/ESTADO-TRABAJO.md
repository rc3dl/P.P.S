# P.P.S — Estado de trabajo

**Actualización:** 13/12/2026  
**Repositorio:** rc3dl/P.P.S  
**Rama:** main  
**SHA base verificado:** 1832178e2d5fb4c649d418d92d0923b1785173f1  
**Supabase autorizado:** PPS · arkojjyaqufiztrycksl · https://arkojjyaqufiztrycksl.supabase.co

## Objetivo en curso

Cerrar las tareas pendientes del prompt maestro sin reiniciar los avances:
1. Validar E2E del directorio paginado para 520 estudiantes, incluyendo accesibilidad y responsive.
2. Verificar el layout de navegación superior del panel admin a 768 px.
3. Validar estado visual/contadores de propuesta vencida y acción Owner-only.
4. Validar el flujo de autoconsulta para cuentas Student sin fila de participante.
5. Revisar capturas reales del candidato y ejecutar las Skills relevantes sobre el SHA exacto.
6. Preparar candidato nuevo solo después de terminar las verificaciones; no desplegar.

## Evidencia de trabajo reciente

- La RPC admin_list_participants está aplicada y versionada; corre bajo SECURITY INVOKER, search_path vacío y políticas RLS.
- Prueba transaccional real sobre 520 filas sintéticas bajo rol authenticated: páginas 50/50/20, sin solapamiento; grupo A–Y/Ñ; búsqueda con/sin acento; filtros combinados; page size 101 rechazado; Student denegado. Rollback verificado, cero fixtures persistidos.
- E2E del volumen de 520 participantes pasó en #445 con búsqueda, filtros, orden, tamaño de página, exportación y móvil.
- El estado de propuesta abierta pero vencida ahora se presenta como “Vencida · pendiente de cierre”; no se alteró el registro de producción.
- Se añadió un E2E para que un Student autenticado sin participante complete los cuatro nombres y grupo sin aprobación manual.
- El hub público recibió correcciones de contraste, arte libre recortado, margen tablet y movimiento hover.
- Se añadió geometría E2E para la navegación administrativa en tablet.

## Workflows

- #445 (49146825088) — completado y verde en SHA b771993cce21a6f427cd394a29b43b566bd587ae; 42 E2E pasaron, 0 fallaron, candidato validado para aquel SHA histórico, no para commits posteriores.
- #447 (49147714070) — cancelada al producirse nuevos commits.
- #454 (49149016214) — última auditoría consultada al registrar este estado, SHA 1832178e2d5fb4c649d418d92d0923b1785173f1, en curso; sintaxis #207 (49149016463) pasó.

## Pendientes / límites

- Ver resultados y evidencias de #454.
- Si hay fallos, corregir y repetir.
- Inspeccionar capturas actuales de landing, participantes, panel admin, propuestas, resultados y Student.
- Revisar las nuevas pruebas para la propuesta vencida y registro Student autoconsultado.
- Tres cuentas Student siguen sin participante porque no hay nombres, grupo ni solicitud verificable; no crear registros por inferencia.
- Un grupo histórico 12 sigue ambiguo; se conserva.
- Supabase mantiene solo la advertencia de protección contra contraseñas filtradas (requiere plan superior).
- OAuth redirect allowlist / Site URL necesitan comprobación manual en Dashboard.
- El historial inicial de migraciones está parcialmente ausente en Git; no fabricar SQL.
- No se ha desplegado. Ninguna aprobación anterior se aplica al SHA actual.

## Próxima acción

Comprobar el estado final de #454; si está verde, descargar y examinar los artefactos ligados exactamente a SHA/attempt, revisar la captura tablet de administración y la prueba de autoconsulta, y solo después ejecutar el siguiente ciclo de calidad sobre el HEAD vigente.
