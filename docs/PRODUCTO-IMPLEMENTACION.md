# P.P.S — Producto e implementación funcional

**Fuente de implementación:** rama `main` del repositorio `rc3dl/P.P.S`.  
**Última auditoría integral comprobada:** #906, SHA `b3f78c21e18847e82d08fd8e2deb00aa6c354694`.

Este documento describe el comportamiento presente en el código y los contratos automatizados. No sustituye una comprobación de la configuración externa ni certifica por sí solo el estado del Supabase remoto.

## Experiencia pública y estudiantil

- La web presenta las propuestas de la Promoción 2027, las categorías de participación, las prendas y resultados que se hayan publicado.
- El registro estudiantil usa Google OAuth o correo OTP y completa cuatro campos independientes: primer nombre, segundo nombre, primer apellido y segundo apellido.
- El grupo se selecciona de A–Y, incluida Ñ. La secuencia contiene 26 opciones; no se añade Z por inferencia.
- El alta crea o vincula el participante sin aprobación administrativa de la cuenta.
- Student puede corregir únicamente los datos personales autorizados. No puede cambiar su correo, rol, IDs internos, grado ni historial de votos.
- Una cuenta Student activa puede emitir una papeleta por propuesta abierta. El comentario es opcional y privado.

## Participantes y administración

- El directorio administrativo permite búsqueda, filtros, paginación y orden español Grupo → Nombre.
- Lectura, creación, importación, edición operativa, edición transversal, activación, eliminación y exportación de participantes son capacidades separadas.
- Los CSV de participantes, propuestas, votos, resultados y auditoría respetan permisos específicos y neutralizan contenido que pudiera interpretarse como fórmula.
- La exportación del historial recupera las filas por lotes y comprueba la integridad del total; no sustituye un historial completo por una página parcial.

## Centro de permisos

El panel **Permisos del equipo** permite al Owner administrar individualmente los permisos de las cuentas Admin y Co-owner. Incluye valores predeterminados por rol, activación/desactivación individual, restauración de valores predeterminados y controles para activar o desactivar todos los permisos delegables.

Las capacidades abarcan directorio, propuestas, imágenes, votos, resultados, equipo/invitaciones y auditoría. Los accesos sensibles y peligrosos no se conceden por defecto. La cuenta Owner conserva permisos inmutables y no puede ser administrada desde la matriz. La comprobación se realiza también en Supabase, no solo en la navegación React.

## Propuestas, votaciones y resultados

- La creación de una propuesta con su opción inicial se realiza de forma atómica.
- Staff puede crear y preparar propuestas propias de acuerdo con sus permisos. Editar propuestas de otros autores y editar después de iniciada la votación son permisos independientes.
- Abrir y cerrar una votación son capacidades separadas. Activar una propuesta no equivale a abrir la votación.
- Publicar u ocultar resultados requiere `proposals:publish`.
- La papeleta comienza en estado `pending`; el cliente no puede autoaprobarla.
- El Owner posee por defecto la lectura, revisión, anulación y exportación de votos. Puede delegar capacidades concretas a Admin o Co-owner. Solo las papeletas aprobadas alimentan el recuento oficial.
- El resumen administrativo de votos usa `public.admin_vote_dashboard_summary()` cuando la función está disponible y conserva una ruta alternativa paginada compatible.
- Los comentarios de voto son privados y no se exponen en la vista pública de resultados.

## Auditoría técnica y evidencia

La auditoría #906 del 15/12/2026 terminó con once jobs físicos en éxito, `complete_audit=true` y `candidate_eligible=true`. App Quality reportó `PASSED_CLEAN` para 68/68 escenarios visuales. Candidate Validation descargó y verificó el artefacto Pages candidato exacto.

Los tests del navegador usan fixtures controlados. `database-contracts` ejecuta migraciones y contratos en PostgreSQL efímero. Estas pruebas no realizan autenticación real con cuentas institucionales ni prueban escrituras en Supabase de producción.

## Migraciones y servicio remoto

El árbol actual contiene 14 archivos SQL en `supabase/migrations/`, incluidas las migraciones de hardening, registro Student-only, directorio, resumen de votos, trigger de recuentos y Centro de permisos. **No se infiere que estén todas aplicadas en el proyecto remoto.** En esta actualización documental no se consultó el ledger remoto, no se ejecutó DDL/DML y no se modificó configuración Auth, RLS o Storage.

## Pendientes externos que no se deben dar por completados

- Verificar Google OAuth, Site URL, Redirect URLs, correo OTP/SMTP y protección frente a contraseñas filtradas en el dashboard de Supabase.
- Verificar en el proyecto remoto qué migraciones están aplicadas y reconciliar cualquier diferencia sin reconstruir historia por conjetura.
- Probar Auth, RPC, RLS y Storage con cuentas sintéticas en un entorno aislado antes de autorizar pruebas productivas.
- Verificar Pages y el Environment `github-pages`; el candidato #906 es elegible técnicamente, pero no está publicado ni cuenta aquí como aprobado por el propietario.
