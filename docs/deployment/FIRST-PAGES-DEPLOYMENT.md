# P.P.S. — Preparación del primer deployment de GitHub Pages

Estado: PREPARACIÓN EN CURSO — PUBLICACIÓN BLOQUEADA POR DISEÑO  
Última revisión: 2026-12-12  
Rama de trabajo autorizada: `main`

## 1. Identidad del candidato auditado

- Repositorio: `rc3dl/P.P.S`
- HEAD de `main` verificado al iniciar esta revisión: `bf97daaa820edec2fe06cf2dee26d565ca1ad723`
- Workflow de auditoría: `P.P.S Skills and Quality Audit`
- Run #360: `49057640829`
- Candidato: `pps-pages-candidate-360`
- Artifact ID: `16652747154`
- Digest GitHub: `sha256:a8aad8f3278bf0cc37cac7b0991692168e3b7594abdaf0b5505455daef225e24`
- Tamaño: 207520 bytes
- Estado: no expirado al momento de la revisión.

El run #360 terminó con éxito en los ocho jobs: `security-contracts`, `kge-core`, `graph-explorer`, `app-quality`, `skills-integrity`, `skills-probes`, `candidate-validation` y `finalize-review`. El paquete GPT-6 de revisión es el artefacto `pps-gpt6-review-packet-360` (ID `16653075524`, digest `sha256:ed8829ef74215f9fe0a83e2ef6cd24019537b6572b77cceca17fd8587c496cc8`).

La identidad del artefacto y su digest de GitHub se contrastaron con los metadatos del run y la verificación independiente registrada por candidate-validation. Esto no constituye aprobación para publicar: la aprobación de publicación debe ser posterior, explícita, humana y vinculada al SHA y digest exactos.

## 2. Revisión visual puntual de la evidencia #360

Se examinó visualmente la captura `student-published-results-prenda-mobile-320.png` del artefacto de cobertura visual.

Observaciones:
- La composición a 320 px conserva una sola columna, tarjetas legibles y márgenes laterales coherentes.
- La sección de resultados publicados, la navegación de categorías y la tarjeta de resultado caben en el viewport sin evidencia visible de desbordamiento horizontal.
- El enlace “Saltar al contenido” aparece visible porque la captura conserva el foco de teclado sobre el enlace de omisión. Es el comportamiento accesible esperado de `:focus-visible`, no un elemento permanentemente superpuesto ni un defecto de layout. No debe ocultarse para “limpiar” la captura.
- Esta captura individual no sustituye la inspección visual de las matrices restantes de Owner, Admin, Co-owner y Estudiante ni permite declarar la auditoría visual completa por sí sola.

## 3. Estado del workflow de publicación

`.github/workflows/deploy.yml` continúa intencionalmente desactivado. Su versión actual falla de forma cerrada y no contiene build, carga de Pages, permiso `pages: write` ni acción de despliegue.

No se debe habilitar publicación hasta que el workflow nuevo implemente y pruebe, como mínimo:

1. Disparo manual solamente, sin eventos `push`, `pull_request`, `release` ni `schedule`.
2. Rechazo de cualquier ejecución que no se origine desde `refs/heads/main`.
3. SHA candidato obligatorio y validación de formato.
4. Verificación del run de auditoría: workflow exacto, rama `main`, SHA idéntico, estado `completed/success`, intento más reciente y jobs requeridos aprobados.
5. Validación de aprobación GPT-6/propietario posterior a la finalización de la auditoría mediante `approval_gate.py`; el SHA, digest y manifiesto deben coincidir exactamente.
6. Descarga del artefacto por ID exacto desde el run aprobado, comprobación del digest SHA-256 reportado por GitHub y verificación del manifiesto interno, productor, run/attempt y hashes de todos los archivos con `verify_candidate_archive.py`.
7. Rechazo de artefactos expirados, ambiguos, duplicados, alterados o pertenecientes a otro SHA/run/productor.
8. Un entorno GitHub Environment de producción con revisores obligatorios configurados en GitHub; el workflow debe fallar si no detecta la protección esperada.
9. Concurrencia exclusiva y no cancelable durante la sección crítica; una ejecución repetida del mismo candidato debe rechazarse o quedar bloqueada.
10. Permisos mínimos: lectura durante validación; `pages: write` y `id-token: write` únicamente en el job de publicación.
11. Evidencia inmutable por intento: inputs, SHA, run/attempt, artifact ID, digest, manifiesto, aprobador, resultado de cada control y estado final.
12. El job de publicación debe consumir exclusivamente el directorio extraído y verificado del candidato; no reconstruir el sitio desde HEAD ni aceptar un ZIP distinto.

La aprobación del Environment y la aprobación de candidato son controles distintos y ambos son obligatorios. Una aprobación del Environment no sustituye la aprobación de candidato, ni viceversa.

## 4. Configuración de GitHub Pages aún por confirmar

No se ha podido leer la configuración administrativa de Pages/Environments mediante la integración disponible en esta sesión. No asumir que Pages ya está configurado como `GitHub Actions`, que el entorno de producción existe o que sus revisores están protegidos.

Antes del primer deployment, un administrador debe confirmar en Settings → Pages:
- Source: GitHub Actions.
- No existe una fuente paralela desde una rama que pueda publicar cambios sin el gate aprobado.
- La URL esperada del proyecto es `https://rc3dl.github.io/P.P.S/`.

También debe confirmar en Settings → Environments que el Environment de producción existe y exige aprobación de los revisores autorizados. El workflow debe validar esa configuración antes de habilitar la acción de publicación.

## 5. Compatibilidad de rutas y recursos

El proyecto ya define en `vite.config.js` la base `/P.P.S/` cuando `GITHUB_ACTIONS` está presente y `/` en desarrollo local. `index.html` usa `%BASE_URL%` para el favicon, pero el entrypoint React está escrito como `/src/main.jsx`; Vite normalmente reescribe el entrypoint durante el build, por lo que el HTML compilado debe inspeccionarse y servirse bajo el prefijo real.

La validación final debe inspeccionar `dist/index.html` y cada URL de CSS/JS/assets, luego servir el directorio compilado bajo el prefijo `/P.P.S/` y comprobar:
- HTTP 200 para HTML, CSS, JS, fuentes, imágenes y favicon.
- Ausencia de recursos locales solicitados desde la raíz del dominio.
- Navegación interna y actualización directa de las rutas soportadas.
- Retorno de OAuth a la URL bajo `/P.P.S/` sin perder el callback.
- Funcionamiento en 320, 390, 768, 1024 y 1440 px.

No debe suponerse que el ZIP del candidato es publicable únicamente porque se generó.

## 6. Pruebas de seguridad requeridas para el gate

El pipeline no estará listo hasta que exista evidencia reproducible de todos estos casos:

| Caso | Resultado obligatorio |
|---|---|
| SHA aprobado y artefacto exacto | Validación positiva; todavía sin publicar en modo de prueba |
| SHA distinto | Rechazo |
| Digest alterado | Rechazo antes de extraer/publicar |
| Manifiesto o hash interno alterado | Rechazo |
| Aprobación ausente, revocada o anterior a la auditoría | Rechazo |
| Artefacto expirado o ambiguo | Rechazo |
| Run fallido, incompleto, de otra rama o workflow | Rechazo |
| Productor/job/attempt diferente | Rechazo |
| Environment sin revisores exigidos | Rechazo |
| Ejecución duplicada o concurrente | Bloqueo/rechazo sin publicar |
| Error en cualquier validación | Cero llamadas a deploy-pages |

Las simulaciones no deben llamar a `deploy-pages`, crear deployments ni modificar el estado público de Pages.

## 7. Procedimiento del primer deployment (todavía no autorizado)

1. Confirmar manualmente la configuración Pages y los revisores del Environment.
2. Revisar el commit candidato final y ejecutar la auditoría completa sobre ese SHA.
3. Revisar el paquete de evidencia y los hallazgos visuales.
4. Emitir aprobación humana explícita vinculada al SHA, run, artifact ID y digest exactos.
5. Disparar manualmente el workflow con esos identificadores.
6. Aprobar el Environment de producción cuando GitHub solicite la revisión.
7. Verificar la evidencia de preflight y que el job esté publicando exactamente el candidato aprobado.
8. Después de publicar, comprobar la URL pública, recursos, rutas, OAuth y capturas en los cinco tamaños.

**Este documento no autoriza el paso 5 ni la publicación.** Se requiere una nueva aprobación humana explícita para el deployment concreto, emitida después de revisar el SHA y digest definitivos.

## 8. Estado de finalización

- [x] HEAD y run #360 recuperados.
- [x] Artifact ID, digest, tamaño y estado de expiración contrastados.
- [x] Jobs de auditoría #360 comprobados.
- [x] Captura móvil 320 px inspeccionada visualmente.
- [ ] Revisión visual completa del resto de capturas de todos los roles y viewports.
- [ ] Workflow seguro implementado y probado con casos positivos/negativos.
- [ ] GitHub Environment de producción y revisores confirmados.
- [ ] Configuración real de Pages confirmada.
- [ ] Prueba de rutas y recursos del build bajo `/P.P.S/`.
- [ ] Candidato final fijado por SHA y digest después de todos los cambios.
- [ ] Aprobación humana específica del primer deployment.

**No publicar, no desplegar, no cambiar configuración de Pages ni ejecutar operaciones de producción durante esta fase.**


## 9. Implementación técnica preparada en la iteración siguiente

### Corrección visual del perfil de Estudiante

La matriz #361 (39/39 E2E) conservaba un defecto menor de composición en el perfil activo a 320 px: los enlaces secundarios «Editar mi perfil» y «Cerrar sesión» aparecían contiguos. Se cambió el marcado para agruparlos en `.student-profile-actions`, con separación horizontal, salto de línea y controles de al menos 44 px. La prueba visual ahora verifica la separación física entre ambos controles, no solo su existencia.

### Gate de Pages

La infraestructura añadida comprende:
- `.github/scripts/deployment_preflight.py`: verificación de SHA actual de `main`, approval gate, run exitoso full, IDs y digest GitHub del candidato/review packet, manifiestos schema 2, hashes internos, productor y source build, configuración Pages, Environment y ausencia de una publicación anterior del mismo SHA.
- `.github/scripts/test_deployment_preflight.py`: pruebas positivas y negativas aisladas para el paquete de revisión, firma de aprobación ligada al candidato exacto, SHA distinto, artefacto modificado, Pages source, revisores, bypass de administradores, allowlist y bloqueo de duplicados.
- `.github/workflows/deploy.yml`: ejecución manual solamente, concurrencia global no cancelable, preflight sin permisos de escritura, segundo preflight después de la aprobación del Environment y publicación limitada al directorio verificado del artefacto. Las acciones externas están fijadas a commits completos.
- El workflow de auditoría incorpora el nuevo contrato de deployment en `security-contracts` y `actionlint` analiza tanto el workflow de auditoría como el de Pages.

El gate no reconstruye el sitio desde HEAD: descarga el artefacto exacto por ID, valida el digest GitHub y los cinco archivos del manifiesto, y solo entrega ese directorio a `upload-pages-artifact`. El job `publish` tiene `pages: write` e `id-token: write`; el job de preflight tiene permisos de solo lectura.

### Aprobaciones separadas

El Issue #1 no contenía comentarios de aprobación durante la revisión. Por diseño, el preflight debe detenerse mientras no exista una aprobación del propietario posterior a la auditoría y ligada al SHA, artifact ID, digest, manifiesto y review packet exactos. Además, GitHub Environment `github-pages` exige una revisión humana separada antes de que se ejecute el job con permiso de Pages.

La aprobación de candidato y la aprobación del Environment no son intercambiables. La segunda será la aprobación humana específica del intento concreto de publicación. No se debe aprobar un Environment ni iniciar el workflow durante esta fase.

### Configuración que necesita el administrador del repositorio

El conector no expuso permisos administrativos suficientes para verificar o cambiar Settings → Pages / Environments. No se han cambiado esas preferencias. Antes del primer lanzamiento hay que establecer y verificar:
1. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. Crear/confirmar Environment **`github-pages`**.
3. Required reviewers: cuenta propietaria `rc3dl`.
4. Prevent self-review habilitado cuando GitHub lo permita y administrator bypass deshabilitado.
5. Deployment branch policy: custom branch allowlist con **solo `main`**.
6. No mantener una fuente paralela desde una rama.

El script de preflight consulta estas configuraciones por API y aborta si falta cualquiera. No crea automáticamente el Environment ni cambia Settings.

### Límites de validación

- Las rutas de la SPA son rutas hash (`#inicio`, `#votaciones/...`, `#resultados`, `#admin`); al refrescar el navegador se vuelve a servir `/P.P.S/` y React restaura la vista desde el hash. OAuth usa `BASE_URL` para el redirect.
- El paquete #361 confirma en su HTML compilado CSS, JS y favicon bajo `/P.P.S/`; el ZIP incluye `.nojekyll`.
- La navegación local en navegador Chromium fuera de Actions fue bloqueada por el entorno con `ERR_BLOCKED_BY_ADMINISTRATOR`; no se ha usado ese fallo como prueba de la aplicación. Las capturas y pruebas Playwright de CI sí se inspeccionan, y se añadirá una regresión visual para la separación de acciones.
- La configuración real del sitio Pages y del Environment permanece **no confirmada** hasta que el preflight pueda consultarla en una ejecución de Actions.

### Historial de candidatos revisados

El run #361 corresponde a `b1a151e315c75e0724806cc1c78317487ae9ce09`, candidato `pps-pages-candidate-361`, ID `16654091707`, digest `sha256:cce37ebac6426b72db3fef78964d6efd7b0a9e2178fe5b6d52d2d573cb47c2e1`. Ese candidato precede a la corrección del perfil Estudiante y no es elegible para publicación.

El run #362 corresponde a `9ff72fca6179cfbe5c08ac32b745cf618c63e1d0`, candidato `pps-pages-candidate-362`, ID `16654527184`, digest `sha256:d94fbccf14741cc2a649766a0b6229db080deae896f96ede0bc448a949f2ad42`; manifiesto SHA-256 `56ce8d2e7a0b0cc116bfc690057b6c65f72a3ffece78729c812463e1625e966e`. El paquete GPT-6 de revisión #362 es ID `16654672089`, digest `sha256:5891588d570ef3629e7407ae901892ac3613978b7c9013c1071c2dd83bd44174`. Ambos ZIP se descargaron y sus inventarios/hashes se verificaron. Este candidato contiene la corrección visual, pero **no se desplegará desde este estado** porque la documentación de preparación y la plantilla de revisión se están corrigiendo ahora; se generará una auditoría completa nueva sobre el SHA resultante de `main` antes de seleccionar el artefacto final.

La revisión visual/funcional detallada y los hallazgos pendientes se registran en `docs/deployment/GPT6-DEPLOYMENT-READINESS-REVIEW.md`.

