# Validación y aceptación de una réplica

Una réplica se acepta por capacidades demostradas en el repositorio destino, no por semejanza del árbol ni por cantidad de archivos copiados.

## Estados de cada capacidad

Usa uno de estos estados por componente:
- **Presente:** existe en el destino.
- **Adaptado:** existe y sus rutas/contratos fueron ajustados al destino.
- **Ejecutado:** la prueba o herramienta realmente corrió.
- **Aprobado:** existe un resultado aprobatorio ligado al SHA exacto.
- **No aplicable:** se justificó con características del destino.
- **Bloqueado:** falta acceso, dependencia, permiso o evidencia.
- **Pendiente:** todavía no se completó.

No conviertas «presente» en «aprobado».

## Puertas mínimas

### 1. Bootstrap
- Los agentes entran por una guía única y clara.
- Las instrucciones de cada entorno no se contradicen.
- La rama y el alcance se resuelven desde la autorización real del propietario.
- Ningún documento impone rutas o roles de P.P.S. al destino.

### 2. Skills y routing
- El manifiesto es válido y dinámico.
- Cada fuente upstream tiene pin inmutable, licencia y recursos obligatorios comprobados.
- Los archivos originales se conservan íntegros.
- El router selecciona lo pertinente y tiene fallback seguro.
- Cada receta define dependencias, precondiciones, producto, pruebas y gate.
- El reporte separa instalación, lectura, aplicación y ejecución de herramientas.

### 3. Herramientas y Knowledge Graph
- Las herramientas ejecutables están identificadas por modo y compatibilidad.
- Los tests del core y adapters aplicables pasan.
- Los adapters específicos del destino se identifican como tales.
- El análisis KGE es read-only y no ejecuta código descubierto.
- Los comandos funcionan en el stack real, no solo en una receta copiada.

### 4. Calidad del producto
- Las pruebas propias del destino existen y corren.
- Contratos, fixtures y datos sintéticos son coherentes con el producto.
- Si hay interfaz, las rutas/roles/estados/viewports relevantes tienen cobertura y evidencia.
- Si no hay UI, existen controles de calidad adecuados a API, CLI, servicio o librería.
- La revisión visual/perceptual está separada de los resultados automatizados.

### 5. CI y procedencia
- Workflows/actions tienen sintaxis válida y permisos mínimos.
- Los jobs requeridos y sus dependencias son deterministas.
- Los jobs omitidos quedan como omitidos/no requeridos, nunca como aprobados.
- Los artifacts se validan por identidad, productor, attempt, digest y contenido.
- La auditoría completa verifica todos los dominios obligatorios.
- El deploy queda separado y no se ejecuta como efecto lateral de la réplica.

### 6. Memoria y continuidad
- Los baselines se construyen desde evidencia limpia y actual.
- Los fingerprints incluyen todas las dependencias relevantes.
- La invalidación por cambios de código, fixtures, configuración o runtime funciona.
- El siguiente agente puede reanudar desde el reporte, sin depender de esta conversación.

## Evidencia que debe quedar

- Inventario de archivos del destino.
- Mapa de equivalencias fuente/destino.
- Matriz de portabilidad y razones de exclusión.
- Estado por capacidad.
- Comandos exactos, versiones y exit codes.
- Logs, artifacts y SHA/digests pertinentes.
- Jobs omitidos, bloqueos y limitaciones.
- Identidad de commit para cada conclusión.
- Registro de revisión humana cuando el gate dependa de ella.

## Criterio de aceptación final

La réplica puede denominarse **funcionalmente instalada** solo si el bootstrap, selección/lectura de Skills, herramientas pertinentes, pruebas del destino, CI y procedencia funcionan en el SHA final y existe evidencia verificable para cada capacidad requerida.

Puede denominarse **equivalente en alcance** solo si además se revisó explícitamente la paridad del blueprint y cada capacidad ausente fue implementada, sustituida por equivalente, o marcada como no aplicable con justificación.

No es equivalente si:
- solo copió documentos;
- la CI no corre;
- los Skills no se verifican;
- el router no produce planes válidos;
- no se puede demostrar la procedencia;
- baselines históricos se presentan como evidencia nueva;
- el producto destino no tiene pruebas propias;
- existen contradicciones entre entrypoints.

El informe final debe separar lo que quedó funcional, lo que se adaptó, lo que fue no aplicable, lo bloqueado y lo pendiente.

## Separación e interacción del modo de exportación

- [ ] Las guías están marcadas como inactivas y fuera del flujo normal del repositorio original.
- [ ] Ningún bootstrap diario añade la exportación como Skill, workflow o tarea periódica.
- [ ] La réplica solo se activa por petición explícita del propietario.
- [ ] La primera interacción de la IA es una única pregunta abierta sobre el resultado deseado; no un cuestionario técnico.
- [ ] El agente inspecciona por sí mismo el destino y solo solicita el dato que realmente falte para continuar.
- [ ] No se copian los baselines o artifacts del producto fuente como evidencia del destino.
- [ ] El executor Flow D específico del proyecto fuente se sustituye por un runner adaptado al destino.

## Verificación del inventario fuente

- [ ] El catálogo cubre los 83 archivos del directorio .github/scripts/ del snapshot exacto.
- [ ] El catálogo incluye las tres composite actions y los tres workflows y distingue audit, lint y deploy.
- [ ] Las cifras de Skills, jobs y recursos se derivan de manifiestos/árbol actuales, no se fijan como constantes.
