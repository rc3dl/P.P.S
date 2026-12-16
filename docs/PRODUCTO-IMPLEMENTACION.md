# P.P.S. — Producto e implementación funcional

Este documento resume las funciones de la aplicación. El comportamiento efectivo se implementa en `src/` y los contratos de base de datos en `supabase/migrations/`.

## Experiencia pública y estudiantil

- La web presenta las propuestas de la Promoción 2027, categorías de participación, prendas y resultados publicados.
- El registro estudiantil utiliza Google OAuth o correo OTP y solicita cuatro campos separados: primer nombre, segundo nombre, primer apellido y segundo apellido.
- El grupo se selecciona de A–Y, incluida Ñ. La lista implementada contiene 26 opciones y no añade Z por inferencia.
- El alta crea o vincula al participante sin aprobación administrativa de la cuenta.
- Student puede corregir únicamente los datos personales permitidos.
- Una cuenta Student activa puede emitir una papeleta por propuesta abierta. El comentario es opcional y privado.

## Participantes y administración

- El directorio administrativo permite búsqueda, filtros, paginación y orden español Grupo → Nombre.
- Lectura, creación, importación, edición operativa, edición transversal, activación, eliminación y exportación son capacidades separadas.
- Los CSV respetan permisos específicos y neutralizan contenido que pudiera interpretarse como fórmula.
- La exportación del historial recupera filas por lotes y comprueba la integridad del total.

## Centro de permisos

El panel **Permisos del equipo** permite al Owner administrar individualmente las capacidades de las cuentas Admin y Co-owner. Incluye valores predeterminados por rol, activación/desactivación individual, restauración de valores predeterminados y controles para activar o desactivar todos los permisos delegables.

Los accesos sensibles no se conceden por defecto. La cuenta Owner conserva permisos inmutables y no puede ser administrada desde la matriz. La comprobación de autorización también se realiza en Supabase, no solo en la navegación React.

## Propuestas, votaciones y resultados

- La creación de una propuesta con su opción inicial se realiza de forma atómica.
- Staff puede crear y preparar propuestas propias de acuerdo con sus permisos. Editar propuestas de otros autores y editar después de iniciada la votación son permisos independientes.
- Abrir y cerrar una votación son capacidades separadas. Activar una propuesta no equivale a abrir la votación.
- Publicar u ocultar resultados requiere la capacidad correspondiente.
- La papeleta comienza en estado `pending`; el cliente no puede autoaprobarla.
- El Owner posee por defecto la lectura, revisión, anulación y exportación de votos. Puede delegar capacidades concretas a Admin o Co-owner.
- Solo las papeletas aprobadas alimentan el recuento oficial.
- Los comentarios de voto son privados y no se exponen en la vista pública de resultados.

## Validación

- Las pruebas unitarias están en `tests/unit/`.
- Las pruebas de navegador están en `tests/e2e/` y usan fixtures controlados.
- Los contratos SQL están en `supabase/tests/` y deben ejecutarse en una base aislada.
- Una prueba con fixtures no certifica por sí sola que los proveedores externos, usuarios, políticas y migraciones del proyecto Supabase remoto estén correctamente configurados.

## Servicio Supabase

El repositorio conserva las migraciones SQL de la aplicación: registro Student-only, perfiles, propuestas, privacidad de comentarios, hardening, directorio, resumen de votos, trigger de recuentos y Centro de permisos.

No se debe asumir que todas las migraciones versionadas están aplicadas en un proyecto remoto. Antes de aplicar cambios, compara el historial real y valida Auth, RLS, RPC y Storage en un entorno aislado. No ejecutes cambios en producción sin autorización explícita.
