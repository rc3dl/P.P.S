# P.P.S — Informe de aplicación de Skills y revisión visual

## Identidad y procedencia

- **Repositorio:** \`rc3dl/P.P.S\`
- **Rama de trabajo:** \`feat/full-skill-utilization\`
- **Auditoría integral de referencia:** [run #835](https://github.com/rc3dl/P.P.S/actions/runs/49418093976), attempt 1, suite \`full\`.
- **SHA auditado por #835:** \`17a4ef65644c39c6b65b58e08574289aa35e129b\`. No es el HEAD actual: después llegaron commits de optimización E2E.
- **Último run antes de esta tanda:** [#840](https://github.com/rc3dl/P.P.S/actions/runs/49423961584), SHA \`ce9aabbfa7dd0acd242a18256c0a5f8d47ab63b3\`, suite de impacto: App Quality y finalizador pasaron; Skills Integrity, Skills Probes, Security, KGE y Graph Explorer fueron omitidos por el selector. No es una auditoría integral.
- **Skills bundle verificado:** artifact \`pps-skills-bundle-835-attempt-1\`, ID \`16819978790\`, SHA-256 \`dd4546928c2c1699f4acbe38022936e79d4ea9e3145b897797bec0e0b514dd5c\`.
- **Build exacto de App Quality:** artifact \`pps-app-dist-835-attempt-1\`, ID \`16821283037\`, SHA-256 \`93e328398a2e80eaa7466761909a6ff895cb1d8c53228fe589ab93efc2d786f\`.
- **Evidencia de App Quality:** artifact ID \`16821482992\`, SHA-256 \`79675f2cfb7ca99b95cfc2b31df625858dee4dfb1a0aaee133f1a2f5a1697664\`.
- **Evidencia de Skills Probes:** artifact ID \`16822956226\`, SHA-256 \`357a0a9b5324ee92f073799f1a309ac08985c1a86b946bf881446b33443080fd\`.
- **Review packet GPT-6:** artifact ID \`16823191166\`.
- **Identidad de bundle:** \`context.json.status=verified\`, 28/28 Skills verificadas; repositorio, SHA, run, attempt, productor y rol coinciden.

Este informe conserva las salidas originales y distingue los comandos ejecutados de la revisión perceptual que hizo el modelo. GitHub Actions no invoca por sí mismo a ChatGPT: instala/valida recursos y ejecuta pruebas; la inspección visual semántica necesita un agente con capacidad para ver las imágenes y leer las Skills.

## Resultado de la auditoría integral #835

La selección de #835 fue \`full\` y el finalizador informó \`complete_audit: true\`. Pasaron:

- \`audit-scope\`
- \`security-contracts\`
- \`skills-integrity\`
- \`app-quality\`
- \`skills-probes\`
- \`kge-core\`
- \`graph-explorer\`
- \`finalize-review\`

\`candidate-validation\` quedó \`skipped\` por estar en una rama feature. No representa una aprobación de candidato ni una autorización de publicación.

Cobertura generada:
- 32 escenarios visuales y 36 de estados: 68 unidades.
- 288 capturas full-page de módulos en ocho viewports de referencia y el viewport adicional de estrés de 320 px.
- 24 recorridos de acceso/ruta en navegador.
- 13 casos de cold-load Layout Shift.
- 28 Skills instaladas y verificadas por procedencia.

## Matriz de aplicación

Los estados distinguen lectura, aplicación y ejecución. «Ejecutado» se reserva para un comando o prueba real; «aplicado» describe una contribución concreta del método a la revisión.

| Skill | Fuente fijada y recursos leídos | Estado de aplicación | Evidencia real y límites |
|---|---|---|---|
| **Impeccable** | \`pbakaus/impeccable@576d05a77ec2ef4751301f5d1d557880b3234391\`; \`SKILL.md\` SHA-256 \`a11f791e6224801ce30ccc89ddb29f988634bd5fa91b46b61538a40397893343\`; critique \`fdb3bfcb8620895b112ed39d9b7096f1ca4471c4bdc0fc2f60cce132db1fb7eb\`; rubric \`ba070404e3f61c62b40c25a5d096b803825408de12a0fbb559b1587c89692866\`; craft-floor \`af89bf8e7209a4b35dec426ccab416cab543bd84740b729c42c10e309a6999bc\`; Operate \`66db3c97508195074f8dbaee1bf964dc69424c99d3d0ac2b65bc8ceac966e37f\`. | \`read-and-applied\` con revisión degradada. | Probe original ejecutado desde \`skills-integrity\`: \`sh <SKILLS_ROOT>/impeccable/scripts/impeccable detect --json src\`, exit 0. Además, el modelo inspeccionó capturas recientes seleccionadas y evaluó especificidad, jerarquía, densidad, responsive y affordances. **Límite:** el detector es análisis de fuente, no crítica de screenshots. No se ejecutó \`impeccable context\` en el checkout real, no se hizo overlay/URL scan en un navegador controlado y no había dos agentes aislados para Assessment A/B. Se declara \`DEGRADED: single-context\`; no se simula independencia. |
| **Design Taste** | \`Leonxlnx/taste-skill@952435f63acece7d2fcb4b4d3c1786c1c43603e0\`; \`SKILL.md\` SHA-256 \`0c7a5852a5217be79cab422c6d58329b776f0c25bd6da8a7a01707ce75be6206\`. | \`read-and-applied\`. | Se ejecutó el \`consistency.mjs\` original en 1440/768/390 px y \`copy-lint.mjs\` (exit 0). Reporte raw: 36 observaciones, 22 FAIL y 14 WARN; preservado sin editar. Clasificador derivado: 4 falsos positivos, 19 no aplicables por estructura de plantilla incompatible, 3 secuencias intencionales, 2 advisories de diseño, 1 observación de medición y 7 pendientes de revisión humana. El \`layout-check\` original no se ejecutó porque exige \`.wrap\` y \`sections[]\`, ausentes en esta SPA; se usó el contrato nativo de P.P.S. |
| **Emil Design Engineering** | \`emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2\`; \`SKILL.md\` SHA-256 \`4227d85116f3aedbfaf59bead116ce21dbb7071d5134551ae8cca5dc2a52c6a8\`. | \`read-and-applied\`. | Se aplicaron sus pautas de jerarquía, spacing, feedback de controles, transform/opacity, interrupciones, reduced motion y coherencia sobre capturas y fuente de los módulos. Es una Skill de instrucciones; no existe un CLI independiente que se haya ejecutado. La revisión fue de un solo contexto, no un segundo agente independiente. |
| **Web Design Guidelines** | \`vercel-labs/web-interface-guidelines@434b7f91364665f2f733b310ec54809bf8f37937\`; \`SKILL.md\` SHA-256 \`360b1240acfffa95e76373db9f837a1f28aba8f6d4c361e3d588be0eaefaa070\`; \`references/command.md\` SHA-256 \`d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234\`. | \`read-and-applied\` en revisión limitada. | Se usaron sus reglas de semantic HTML, labels, focus-visible, reduced motion, contenido largo y tamaños táctiles para interpretar las pruebas de accesibilidad y las capturas. No se afirma una ejecución completa de un linter original: la Skill proporciona reglas/command reference, no un probe equivalente al de Taste. |
| **Break UI** | \`emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2\`; \`SKILL.md\` SHA-256 \`350dec2a6b65dfa36d247e2d7091cb8a9fd121254b0a9a6f11f54c04f3de0683\`; \`CATALOG.md\` SHA-256 \`80522dcc81039bf317bce5adcb7b499e9d9da3c98952abb4dfb34ba6c1c32360\`. | \`read-and-applied\`. | Aplicado mediante \`tests/e2e/break-ui-worst-case.spec.js\` y \`admin-results-layout.spec.js\`: datos vacíos, uno, 1.284, títulos largos, descripciones, roles y nueve anchuras. No se presenta un CLI independiente de Break UI; la ejecución concreta es Playwright App Quality. |
| **Fix Layout Shift** | Emil SHA; \`SKILL.md\` SHA-256 \`b94972d62d55869c9ca6c69bcc24f5f00f5d8bd21051f6f76fab54cf46c39d87\`; \`CATALOG.md\` SHA-256 \`f283431a0660940023155c79b1d09257567083a3ad64cc8be68e98d2972ffd05\`. | \`read-and-applied\`. | \`pps-layout-shift-audit.mjs\`: 13 escenarios bajo slow-4G y CPU 4×; \`MEASURED_BELOW_CLS_REVIEW_THRESHOLD\`, 0 casos sobre el umbral de revisión. El umbral es una señal de revisión, no un resultado de campo/Core Web Vitals. |
| **Mobile Native** | Emil SHA; \`SKILL.md\` SHA-256 \`153a52f33f1dbe992404a05139616fb9e1c227fee4e81d5a0513780a5caf0331\`. | \`read-and-applied\` para emulación. | Se revisaron las matrices de 320/360/390/430 px, 768/1024 px y escritorio, navegación administrativa, tarjetas, formularios y controles táctiles. No se usaron teléfonos físicos; safe area, teclado virtual y WebView de iOS/Android siguen requiriendo hardware. |
| **Improve Animations** | Emil SHA; \`SKILL.md\` SHA-256 \`d85710d9046371d32fe11f7694ddea7f28d3af92bccf50dd0bb13f11626befb4\`; \`AUDIT.md\` SHA-256 \`90312d201cd8ce7dc8add4147570cd47cdb6c901e9980951d9f7b4851b738524\`; \`PLAN-TEMPLATE.md\` SHA-256 \`e25250c49937e183cca5bc42a057d9f5407a0cacd30d0aad1a4b6d59d7b2a844\`. | \`read-and-applied\` para el análisis de Canvas y la decisión de no añadir/eliminar motion sin evidencia; la auditoría completa por todas las categorías aún queda pendiente. | No se afirma que su auditoría de fuente haya completado toda la aplicación. La cadena de trabajo ahora la exige como etapa read-only anterior a propuestas e implementación. |
| **Find Animation Opportunities** | Emil SHA; \`SKILL.md\` SHA-256 \`ad03701cf21e0400f6f207ba30e4deed5258a77fb5f649e41bded6efdcdad3d4\`. | \`read-and-applied\` como filtro de restraint; sweep completo pendiente. | Se evitó proponer animaciones decorativas nuevas sin propósito. No se ha producido todavía un inventario completo de oportunidades/no-oportunidades por componente; el workflow revisado ahora exige ese reporte read-only. |
| **Animation Performance** | Emil SHA; \`SKILL.md\` SHA-256 \`dbe7b3e2291ca5aeab851f846d5de8a10792e8f191f77c64e9b2c957c529fea0\`. | \`read-and-applied\`. | Benchmark Canvas aislado a 4× CPU: API P95 0,9/1,4/1,6 ms y callback RAF P95 1,4/2,3/3,6 ms en 390/768/1440 px; cero long tasks atribuidas, cero draws en reduced motion y cero draws tras confirmar el hero fuera del viewport. La cadencia RAF general tuvo P95 elevado bajo throttling en tablet/escritorio; no se atribuyó a Canvas sin causalidad. No es medición de GPU/batería física. |
| **Interrupt UI** | Emil SHA; \`SKILL.md\` SHA-256 \`b59edeb59f36e892500a279f3cc51f5b5ef4ed227ebfc3e63b223ac97eecc906\`. | \`blocked\` para la ejecución de interrupciones. | Las instrucciones fueron leídas. No se realizó la secuencia controlada de interrupción al 30/70 %, reversión rápida y muestreo frame-by-frame en navegador controlado; no se marca como ejecutada. El workflow la conserva como gate explícito. |
| **Review Animations** | Emil SHA; \`SKILL.md\` SHA-256 \`1b883627bc5b1fc7ed0b37dd5277ca37195b678e0474429af91129a179235d2f\`; \`STANDARDS.md\` SHA-256 \`2d2c28e9fe98dd55a879bafa1684827c812eb31f6b63fe578141d3978ddc664e\`. | \`blocked\` para un veredicto global. | Se leyeron Skill y estándares y se revisó la evidencia Canvas/reduced motion. No se emitió un \`APPROVE\` global de todas las animaciones; falta el inventario exhaustivo y la prueba completa de interrupciones. |
| **WebApp Testing** | \`anthropics/skills@c82f95bc9d46711013adb11f692bcd915f559ce0\`; \`SKILL.md\` SHA-256 \`51b7349e77ec63b7744a6f63647e7566a0b4d2e301121cc10e8c2113af6556a2\`. | \`read-and-applied\`. | Probe Python Playwright 1.65.2 ejecutado sobre el preview local: abrió página, resolvió label, rellenó y envió formulario, comprobó estado vivo y no registró excepciones. El probe de aplicación recorrió 24 escenarios de rutas/roles; las solicitudes externas esperadas fueron interceptadas. |

## Revisión directa de imágenes

La revisión visual de este informe no se limita a números ni a la existencia de ficheros:

- Se inspeccionaron en hojas de contacto los 32 screenshots de escritorio y los 32 screenshots de estrés de 320 px que representaban los módulos/roles del set visual. Además se abrieron a resolución completa capturas de Inicio móvil 320 px, Resumen administrativo móvil 320 px y «Distribución por propuesta» a 320, 768 y 1440 px.
- La inspección manual fue una revisión de muestra representativa, no una lectura píxel por píxel individual de los 288 archivos. Los 288 archivos están ligados al artifact de App Quality y tienen 288 SHA-256 únicos.
- El set de capturas de Design Taste contiene 23 imágenes y 21 hashes únicos. \`1440-02-copy-length.jpg\`, \`1440-03-effect-kind.jpg\` y \`1440-04-hero-enter.jpg\` comparten el SHA-256 \`2ae7bfb1f0fe64aa78766432d75a6b2f62457594b06f5c6c8e094be4b6e627d1\`. Son tres referencias al mismo contenido visual del hero, no tres pruebas visuales independientes. Se deben deduplicar por hash en el índice derivado sin eliminar los tres hallazgos raw.
- Los reportes y capturas raw originales se conservan sin modificación. El artefacto del proveedor tiene retención limitada; no se afirma persistencia indefinida.

### «Distribución por propuesta»

Capturas del artifact #835:
- 320 px: \`admin-owner-results-card-insets-mobile-narrow-320.png\`, SHA-256 \`dd16f70f3d325b437b67fba274d4c38e04330df41c51462ff660fd9974ccd2af\`.
- 768 px: \`admin-owner-results-card-insets-tablet-portrait-768.png\`, SHA-256 \`b9dff25bf5e18a0158b88c7b83e881cd95542335101fdaba7431c755245f9ebc\`.
- 1440 px: \`admin-owner-results-card-insets-desktop-1440.png\`, SHA-256 \`48285c2de8c30eb2566ea353f37b7c3f84f4aa32c42b360121cd6e432b67a0c1\`.

**Resultado:** no se confirmó un defecto de padding. Los insets permanecen dentro de la tarjeta, el título largo envuelve sin invadir el contador, las etiquetas y las barras no se salen, y no hay overflow horizontal. No se modificó CSS para satisfacer una sospecha no reproducida. Se amplió el E2E para afirmar explícitamente las etiquetas esperadas de 0, 1 y 1.284 votos: 0 %, 0 % y 100 %.

### Brillo de tarjetas públicas

En \`src/styles.css\`, \`.public-hub-card::after\` ya tiene \`display:none!important\`. Se amplió el E2E para comprobar las tres tarjetas, tanto en reposo como al hacer hover, y comparar las mismas propiedades al activar reduced motion. La implementación de la prueba está pendiente de la validación de la nueva revisión integral.

### Observaciones perceptuales pendientes

- En el landing, el H2 principal ronda 46 px y otro H2 37 px en escritorio; en móvil la diferencia observada fue 31 px frente a 24 px. La jerarquía sigue siendo legible, pero la consistencia entre niveles semánticos requiere decisión humana.
- La regla de Design Taste sobre longitud de copy procede de un umbral inglés y no demuestra por sí sola que el texto español sea excesivo.
- El separador entre el grupo de resultados y CTA puede ser una decisión editorial intencional; no debe borrarse sin criterio.
- En tablet, la siguiente sección asoma cerca del fold; la captura no demuestra que el contenido esté cortado.
- En el dashboard de 320 px, parte del texto auxiliar es pequeño/denso. Se registra como observación visual, no como bug confirmado sin una prueba de legibilidad adicional.

## Baselines, invalidación y memoria

En #835:
- 68 unidades actuales.
- 65 \`BASELINE_STORED\`.
- 3 \`REVIEW_REQUIRED\`: \`home.guest.default\`, \`home.student.profile\`, \`home.student.profile-editor\`.
- 0 bloqueadas, 0 ausentes/no ejecutadas y 0 omitidas en el baseline actual.
- 561 entradas históricas fusionadas; 626 entradas totales en el índice.

La memoria objetiva asocia el escenario con fixture SHA, hash del \`dist\` exacto, cierre de dependencias/hash de archivos, viewport/DPR, browser/Playwright/Node, fuentes de Skills y procedencia del job/run/artifact. Sus pruebas cubren invalidación por cambio de fuente, fixture, viewport, Skill, navegador y build; también casos faltantes/corruptos, expiración y \`forceFull\`. La memoria se guarda en artifact de GitHub con retención de 30 días; no es almacenamiento indefinido. Las tres unidades \`REVIEW_REQUIRED\` no se convierten en limpias por conservar el índice.

## Mocks, sesión, reduced motion y Canvas

- Los mocks de Supabase registran rutas de Auth, REST y Storage antes de navegar; los helpers inyectan la sesión sintética mediante \`page.addInitScript\` antes del primer \`goto\`. Los tests comprueban que las solicitudes esperadas estén interceptadas.
- No se encontró un identificador literal \`public.motion.reduced\` en la revisión del repositorio. Sí existen pruebas funcionales que emulan \`prefers-reduced-motion\`, comprueban animaciones/transiciones detenidas, el brillo desactivado y scroll programático instantáneo. Por tanto, el comportamiento de reduced motion tiene pruebas; no se declara que exista un contrato con ese nombre exacto.
- El benchmark Canvas se ejecutó bajo Chromium y CPU 4×. Los draws bajan a cero con reduced motion y cuando el hero sale del viewport. No se puede concluir consumo real de batería, GPU o temperatura de un móvil físico con esa simulación.

## Pendientes que no se deben ocultar

1. Emitir una crítica Impeccable no degradada si hay capacidad de dos agentes aislados y un browser overlay controlable; hoy la revisión fue single-context y el detector ejecutado fue de fuente.
2. Completar el sweep de Improve Animations y Find Animation Opportunities por todas las superficies, con clearance/findings por categoría y referencias \`file:line\`.
3. Ejecutar Interrupt UI con interrupción real de transiciones al 30 %/70 %, reversión rápida y estado final correcto.
4. Emitir un veredicto Review Animations \`APPROVE/BLOCK\` basado en ese inventario, capturas y pruebas; no se ha aprobado globalmente el motion.
5. Revisar las siete observaciones humanas de Design Taste y las tres unidades \`REVIEW_REQUIRED\`. Ninguna preferencia queda aceptada por silencio.
6. Probar en dispositivos iOS/Android físicos los aspectos nativos que Chromium no demuestra.
7. Volver a inspeccionar y hash-vincular capturas nuevas después de cada corrección. La reinspección en nuevo SHA/build es el criterio de cierre, no la edición de código por sí sola.

## Cambios de coordinación preparados en esta revisión

El cambio de routing/planificación propuesto para esta revisión declara un flujo D de 12 pasos: Impeccable, Design Taste, Web Design Guidelines, Break UI, Fix Layout Shift, Mobile Native, Improve Animations, Find Animation Opportunities, Animation Performance, Interrupt UI, Review Animations y Emil Design Engineering. El flujo B de motion cambia a auditoría read-only, oportunidades, retirada condicional, animación aprobada y medición. El router añade normalización de conjugaciones/plurales/alias españoles y salida explícita de lenguaje, intención, objeto, plataforma y alcance; conserva \`needs-review\` y el bloqueo \`fail-closed\` para seguridad. Las nuevas pruebas E2E añaden 0/1/100 % y validan el brillo de las tres tarjetas.

**Estado de validación:** estos cambios se validarán en el commit que contiene este informe. La ruta nueva bajo \`.github/quality/\` está deliberadamente sujeta a la regla fail-safe del selector, que fuerza la auditoría integral de dominios al desconocer un nuevo insumo de calidad. Hasta que ese run final cierre y sus artifacts sean inspeccionados, esta revisión no se declara terminada.

## Seguridad y operación

No se modificó \`main\`, no se creó PR, no se desplegó, no se cambió Pages y no se realizaron escrituras en Supabase remoto. Todos los fixtures de la auditoría son sintéticos.


## Reconciliación de la primera validación del nuevo router (#844)

La primera validación integral de la orquestación nueva fue [run #844](https://github.com/rc3dl/P.P.S/actions/runs/49425675929), SHA `270b939ca48deedc357d42a0d2cd4734c561e797`. Fue una auditoría `full`, no una prueba parcial. Pasaron `audit-scope`, `security-contracts`, `app-quality`, `kge-core` y `graph-explorer`; `skills-integrity` falló en el test del router, por lo que `skills-probes` quedó omitido por su dependencia. `candidate-validation` se omitió correctamente en feature branch.

El test de routing tuvo 8 fallos de 30. Se aislaron cuatro causas concretas:
1. `skillTriggerMatches` usaba `includes()` también para triggers de una sola palabra. Eso permitía falsos positivos por subcadenas: `build` coincidía con `ui`, `exportar` con `expo`.
2. La clasificación de idioma usaba familias semánticas para decidir el idioma. Los verbos españoles `inspecciona` y `optmizaaaar`, al normalizarse a conceptos de auditoría/optimización, hacían que una frase completamente española se etiquetara como `mixed`.
3. El fallback de seguridad solo se bloqueaba cuando no había ninguna Skill seleccionada. La palabra inglesa `review` podía seleccionar Impeccable por la relación conceptual con `critique`, evitando el bloqueo aunque no existiera una Skill específica de seguridad/RLS/autorización.
4. `--all` intentaba ejecutar simultáneamente las cuatro recetas alternativas. La receta de creación A coloca `animate` antes de Break UI, mientras que el workflow de motion B y la auditoría integral D requieren el orden opuesto; su unión producía un ciclo real de dependencias.

Correcciones aplicadas después de #844:
- Los triggers de una sola palabra ahora requieren un token completo. Las frases de varias palabras conservan coincidencia contigua y el matching normalizado.
- Idioma se detecta a partir de acentos y vocabulario superficial original; las familias de sinónimos se usan para intención/routing, no para convertir una frase española a inglés.
- Una petición sensible a seguridad queda bloqueada salvo que la selección incluya una Skill con dominio/ID explícito de seguridad, Auth o RLS. Una Skill genérica de crítica visual ya no levanta el bloqueo.
- `--all` selecciona las 28 Skills, pero usa exclusivamente la receta declarada `D` (`full_audit_entrypoint: true`) como secuencia de auditoría completa. Las recetas A/B/C siguen disponibles como alternativas contextuales, pero no se ejecutan todas como si fueran fases de una misma tarea.
- Se retiró el trigger inglés ambiguo `visual audit` de la receta D. Una revisión de un panel concreto permanece como una selección contextual de Impeccable/Design Taste, mientras que expresiones explícitas de auditoría integral seleccionan D.

La siguiente ejecución debe ser nuevamente `full`, porque cambia el contrato del router y el archivo de calidad bajo `.github/quality/`. No se marcará esta corrección como aprobada hasta que los 30 tests del router, App Quality, Skills Probes, seguridad, KGE, Graph Explorer y el finalizador pasen en el nuevo SHA.
