# Flow D — revisión de producto, accesibilidad y movimiento (#935)

> **Revisión semántica parcial/degradada.** La auditoría automatizada terminó correctamente, pero no equivale a aprobación independiente de diseño. No existe herramienta de subagentes en esta sesión; se hizo una sola pasada en contexto y se declara esa sustitución. No se atribuye una segunda aprobación a la CI.

## 1. Identidad y resultado

- Repositorio: rc3dl/P.P.S
- Rama: main
- SHA: af34c31d7d9499e7cef31cc96492fd792e822c56
- Run: #935, ID 49500263789, intento 1.
- Resultado: success, 11/11 jobs.
- complete_audit=true; candidate_eligible=true; diagnostic_only=false.
- App Quality: 74/74 E2E y 24/24 unitarias aprobadas; 68 escenarios visuales ejecutados.
- Candidate Validation: success; ZIP verificado independientemente; manifiesto schema-2 vinculado a productores exactos; simulación positiva/adversarial aprobada.
- Gate simulation: 8/8 casos negativos aprobados.
- No se ejecutó Deploy, no se creó deployment y no se publicó Pages.

### Artefactos

| Artefacto | ID | Digest |
|---|---:|---|
| pps-pages-candidate-935 | 16860620534 | sha256:dd3f7f64644d51f20485bf62970537f6a1addb41a837ed4a9a44815a39dc4e83 |
| pps-app-dist-935-attempt-1 | 16859737888 | sha256:24454fcfcba7da3132bd3e58ce0948d81dfff055cfc36d7503360ef085a56989 |
| pps-gpt6-review-packet-935 | 16859852280 | sha256:bae4bd8b501587ffb5a422796397335dffc93decf3352e7361274e1e03dcd0d5 |
| pps-visual-baseline-memory | 16860270954 | sha256:8f9ffb6cd7b221b21b1d0d6e6d07021246e92270df028855693f9f2d6efb30b8 |
| App Quality evidence | 16858918972 | sha256:9f3ca4e4e950feef60382fbcf3061e6f20ce4fb6a54e3eba568824d2608e35c0 |
| Skills Probes evidence | 16860027966 | sha256:7da42960c1242259ea4da275b6ddc836c443031459d160af91b22d78866342f2 |
| Aggregate Skills evidence | 16860091797 | sha256:c70f2ae34529c0fa761fdc6c3e13dbffd93f32489f69a23828aeb28bd4eaafcc |
| Candidate Validation evidence | 16859214931 | sha256:76bcf5d712d077c777a67a8bd737ca2dc371c6929010ad873c0d342c9eed2ee6 |
| Finalizer evidence | 16861040307 | sha256:97b417bc2dc1d9277f406b1cd6670d19988029d01dae60aa929f77aaf515bf90 |

Artifacts reportaron expiración el 14/01/2027. El candidato sigue sin desplegar.

## 2. Plan de Skills ligado al SHA

El planificador original se ejecutó en skills-probes; no se sustituyó por selección manual:

- Task ID: 245eacdf1da94064cb9b
- Task SHA-256: a47575ded0b5c62fdd8d545f6b6631d991129697498341cd41c3974a6fb260a9
- Plan JSON SHA-256: 3e9940aeb6e38ae2baeeaa1aab1c5bccb47139c211d26c03a73ab9e5397d2054
- Starting HEAD: af34c31d7d9499e7cef31cc96492fd792e822c56
- Estado: ready; workflow D; 13/28 Skills; 12 pasos; semantic_review_required=true; fallback_used=false.
- El plan y su checksum están en pps-evidence-skills-probes-935-attempt-1.

La Skill frontend-design se seleccionó adicionalmente por el enrutamiento semántico del texto de tarea. Se leyó y aplicó como restricción: preservar la identidad existente, sin inventar una superficie nueva.

## 3. Design Taste — resultados y adjudicación

La sonda consistency se ejecutó en 1440, 768 y 390px y devolvió 27 hallazgos crudos: 17 FAIL y 10 WARN. No hubo errores de navegador. El sweep 1280/1152/1024/896 y el narrow check 320px no encontraron hallazgos. Copy-lint terminó PASS con 195 palabras y cero findings. El layout-check original quedó NOT APPLICABLE porque exige .wrap y sections[] que P.P.S no usa; el contrato nativo del proyecto se validó por separado.

Los 17 FAIL crudos se distribuyen en: container-edges (6), section-height (4), one-heading (2), split-pair (2), centre-axis (1), hero-fill (1) y one-section (1). La mayoría de esas reglas presupone una landing page de secciones de 100vh, un único .wrap y una cuadrícula fija. P.P.S es una aplicación de votación con scroll normal, formularios y paneles; no se impondrán 100vh ni .wrap para silenciar el checker.

Los 10 WARN crudos: stranded-action (3), button-styles, copy-buttons, copy-length, effect-kind, heading-scale, hero-enter y moment-none.

### Hallazgos revisados

- copy-buttons: falso positivo lingüístico. “Acceder con Google” y “Enviar código de acceso” comienzan con verbos españoles; el checker busca una lista de verbos ingleses.
- stranded-action: falso positivo. “Explorar votaciones” queda bajo el contenido relacionado y los resultados publicados; la captura mobile muestra la acción inmediatamente después del texto correspondiente.
- effect-kind: el Canvas del hero es una escena deliberada de la identidad del producto. El benchmark confirma callback RAF p95 de 2.2–5.6ms, máximo 6.3ms, cero draws animados fuera de viewport y cero draws animados con reduced motion. Mantener.
- copy-length: el umbral de 90 palabras incluye labels, campos, botones y helper text del formulario. Copy-lint no encontró problemas; no recortar instrucciones útiles de acceso.
- hero-fill: a 768px el siguiente bloque asoma unos 23px al borde inferior. No corta contenido ni controles; se conserva el peek editorial.
- button-styles: el CTA del hub no pertenece al mismo grupo que los botones de acceso del formulario. La diferencia de ancho refleja contextos distintos.
- heading-scale: 24px en el título de tarjeta de acceso y 28px en el encabezado de sección. La diferencia es contextual y no provoca clipping.
- hero-enter / moment-none: no se añade una entrada animada al hero. El Canvas es el momento visual; el plan 003 mantiene el movimiento de UI deliberadamente sobrio.
- centre-axis, one-heading, one-section, section-height, container-edges y split-pair: las reglas derivan de la plantilla de landing page; no justifican reconstruir la arquitectura de la aplicación.

Los escenarios home.guest.default, home.student.profile y home.student.profile-editor permanecen REVIEW_REQUIRED. Aunque los cinco hallazgos visibles fueron adjudicados, el checker no ejecutó scroll-linked, scroll-reveal, hover-spill, hidden-visual, loop-pause, forms, reduced-motion, dead-IntersectionObserver walk ni hover-move. No marcar esos tres escenarios como baseline-clean hasta completar el recorrido faltante.

## 4. Impeccable

- Context y detectores source, desktop y mobile ejecutados por CI.
- Los tres detectores señalaron el mismo patrón: borde superior dorado de 5px en .canyon-auth-card, con border-radius 18–24px.
- Se conserva porque el plan 003 lo especifica como sustituto estático de la antigua franja animada. Es una decisión deliberada, no un arreglo automático.
- El contexto indica que no existe PRODUCT.md, pero sí una implementación visual incumbente; las refinaciones estrechas pueden continuar sin bloquear y deben preservar el sistema existente.
- Versión detectada: Impeccable 4.13.8; motor 0.1.42. Hay una versión 4.13.16 disponible; no se actualizó en esta sesión.
- No se pudo obtener la doble evaluación independiente ni un Assessment A no influido por los resultados automáticos. Se hizo una sola pasada en contexto; no se presenta como aprobación doble.

## 5. Break UI

La suite worst-case ejecutó 7/7 pruebas: dos de datos extremos y cinco de movimiento/estabilidad. Cubrió nueve viewports (320, 360, 390, 430, 768, 1024, 1366, 1440 y 1920px):

- Votaciones Student con títulos/descripciones al límite de esquema.
- Directorio Owner, revisión de propuestas y cola de votos con nombres, emails y textos largos.
- Interrupción de transiciones alrededor del 30% y 70%.
- Estado estático de arte de categorías, acento dorado y presupuesto público de 180ms/2px.
- Movimiento reducido en ilustraciones de votación.

La Skill Break UI se leyó junto con su catálogo. La cobertura sigue parcial: no hay toggle dev-only en la interfaz; los datos worst-case se inyectan en Playwright. Faltan estados empty/one/huge (incluidos 1000+ registros si la lista no pagina), zoom 200%, dark/RTL, traducciones largas, teclado y avatar ausente. No se hicieron cambios de componentes porque el alcance de esta ejecución era auditoría y los casos existentes pasaron.

## 6. Mobile Native

La Skill y su guía se leyeron; la inspección del código y el test específico pasaron:

- viewport: width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content.
- safe-area env presente.
- -webkit-tap-highlight-color y touch-action: manipulation presentes.
- inputs con 16px; no se bloquea el zoom.
- hover condicionado por hover:hover y pointer:fine.
- 100svh usado donde corresponde; no existe un shell full-screen que requiera 100dvh.
- No se añadió overscroll-behavior global para conservar el scroll documental y el gesto nativo de refresco.
- Una sola theme-color estática; no hay un tema dark independiente.

La prueba Mobile Native específica pasó 1/1. Falta validar en dispositivos Android/iOS físicos, teclado real, safe areas reales y hardware de gama baja.

## 7. CLS / Fix Layout Shift

13 escenarios de carga en frío, slow 4G, CPU 4x y caché desactivada. Ninguno superó el umbral 0.1:

| Escenario | CLS |
|---|---:|
| guest-admin-gateway-390 | 0.0765 |
| guest-admin-gateway-welcome-seen-390 | 0.0765 |
| guest-voting-390 | 0.0735 |
| student-voting-390 | 0.0735 |
| owner-overview-1440 | 0.0329 |
| guest-results-1440 | 0.0127 |
| guest-results-390 | 0.0060 |
| guest-home-390 | 0.0055 |
| guest-voting-1440 | 0.0039 |
| guest-home-1440 | 0.0011 |
| owner-overview-390 | 0.0000 |
| owner-overview-welcome-seen-390 | 0.0000 |
| owner-overview-welcome-seen-1440 | 0.0329 |

El benchmark es de cold navigation; no contiene scroll programático, tabs ni interacción dentro de la página. La Skill Fix Layout Shift permanece parcial hasta cubrir todas las rutas, roles y estados post-interacción.

## 8. Canvas, accesibilidad y movimiento

Canvas con CPU 4x:

| Viewport | API p95 | Callback RAF p95 / máximo | RAF interval p95 | Long tasks / máximo | Draws fuera de viewport |
|---|---:|---:|---:|---:|---:|
| 390px | 1.0ms | 1.7 / 2.1ms | 33.4ms | 1 / 53ms | 0 |
| 768px | 1.5ms | 3.0 / 3.7ms | 100ms | 59 / 91ms | 0 |
| 1440px | 1.8ms | 4.4 / 7.0ms | 166.8ms | 33 / 200ms | 0 |

No hubo Long Animation Frames ni problemas de ciclo de vida. Las long tasks son de ventana y no se atribuyen al callback de Canvas. El intervalo RAF más lento fue 166.8ms en desktop bajo CPU 4x, mientras el callback p95 se mantuvo en 4.4ms; reduced motion produjo cero draws animados y un único redraw estático desktop. Mantener Canvas.

- La prueba unitaria de contrato de movimiento inspecciona las tres hojas CSS y pasa sin keyframes duplicados, transition: all, scale(0) ni ease-in independiente.
- El commit anterior eliminó keyframes duplicados y reglas obsoletas; no se alteró el movimiento efectivo.
- Plan 001: primera aparición de Resultados verificada en cinco anchos.
- Plan 002: la prueba existente visual-module-coverage verifica auto en window.scrollTo y Element.scrollIntoView bajo reduced motion.
- Plan 003: presupuesto de movimiento aprobado en #933; el acento dorado estático se conserva.
- No surgió una oportunidad nueva que pasara los filtros de frecuencia, propósito, reduced motion e interrupción. No se crea plan 004.
- La prueba aria-live de Resultados anuncia solo el encabezado de categoría, no la lista completa.

Review Animations sigue BLOCKED: faltan filmstrips sincronizados normal/reduced y una revisión independiente.

## 9. Ledger de Skills

| Skill | SHA-256 de SKILL.md | Estado |
|---|---|---|
| frontend-design | d91970639e9f5c37682ac7ab60094d35f1c7c1f38d731bd56396563aee10c1d3 | READ-AND-APPLIED; se preservó el sistema existente, sin nueva superficie. |
| impeccable | a11f791e6224801ce30ccc89ddb29f988634bd5fa91b46b61538a40397893343 | EXECUTED / DEGRADED; detectores CI ejecutados, sin dos revisores independientes ni Assessment A independiente. |
| design-taste-frontend | 0c7a5852a5217be79cab422c6d58329b776f0c25bd6da8a7a01707ce75be6206 | PARTIAL; consistency/copy-lint/layout-check ejecutados o clasificados; varios recorridos y recursos semánticos pendientes. |
| web-design-guidelines | 360b1240acfffa95e76373db9f837a1f28aba8f6d4c361e3d588be0eaefaa070 | READ-AND-APPLIED en el alcance inspeccionado; lector de pantalla/dispositivo físico pendiente. |
| break-ui | 350dec2a6b65dfa36d247e2d7091cb8a9fd121254b0a9a6f11f54c04f3de0683 | PARTIAL; Skill/catálogo leídos, 7/7 pruebas pasan; faltan estados/toggle adicionales. |
| fix-layout-shift | b94972d62d55869c9ca6c69bcc24f5f00f5d8bd21051f6f76fab54cf46c39d87 | PARTIAL; Skill/catálogo leídos, 13 cold-load cases; faltan rutas e interacciones completas. |
| mobile-native | 153a52f33f1dbe992404a05139616fb9e1c227fee4e81d5a0513780a5caf0331 | PARTIAL; guía y código inspeccionados, test 1/1; hardware físico pendiente. |
| improve-animations | d85710d9046371d32fe11f7694ddea7f28d3af92bccf50dd0bb13f11626befb4 | READ-AND-APPLIED; auditoría y planes 001–003 actualizados. |
| find-animation-opportunities | ad03701cf21e0400f6f207ba30e4deed5258a77fb5f649e41bded6efdcdad3d4 | READ-AND-APPLIED; sin oportunidades nuevas que pasen los filtros. |
| animation-performance | dbe7b3e2291ca5aeab851f846d5de8a10792e8f191f77c64e9b2c957c529fea0 | READ-AND-APPLIED al benchmark Canvas; dispositivo real pendiente. |
| interrupt-ui | b59edeb59f36e892500a279f3cc51f5b5ef4ed227ebfc3e63b223ac97eecc906 | READ-AND-APPLIED para hover de tarjetas; faltan todos los diálogos/menús/estados. |
| review-animations | 1b883627bc5b1fc7ed0b37dd5277ca37195b678e0474429af91129a179235d2f | BLOCKED hasta filmstrips normal/reduced y revisión independiente. |
| emil-design-eng | 4227d85116f3aedbfaf59bead116ce21dbb7071d5134551ae8cca5dc2a52c6a8 | BLOCKED; no existe segundo revisor independiente y la lectura completa queda pendiente. |

## 10. Próximos pasos

1. Completar los recorridos pendientes de Design Taste y resolver las tres decisiones home REVIEW_REQUIRED.
2. Ampliar Break UI a empty/one/huge, zoom 200%, dark/RTL, traducciones y teclado; decidir si se necesita toggle dev-only.
3. Ampliar CLS a scroll, tabs, estados autenticados y flujos de staff.
4. Capturar filmstrips normal/reduced y obtener revisión independiente de motion.
5. Ejecutar pruebas en dispositivos Android/iOS reales.
6. Completar Emil e Impeccable con un revisor independiente cuando exista la herramienta.

Questions skipped: no se requiere una decisión de UI del propietario para los hallazgos adjudicados; los gates pendientes requieren evidencia independiente y dispositivos, no una preferencia subjetiva.

Impeccable context indicó que no existe PRODUCT.md pero que una refinación estrecha puede continuar sobre la implementación incumbente. No se ejecutó init. Si el propietario quiere establecer un brief de producto/diseño persistente, se puede ofrecer /impeccable init.

A newer Impeccable (v4.13.16) is available. Update now? No se ejecutó update; el contexto indicó que el cambio solo surte efecto en la siguiente sesión.
