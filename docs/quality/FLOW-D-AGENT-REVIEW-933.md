# Flow D — revisión semántica y de movimiento (#933)

> DEGRADED REVIEW — no es una aprobación independiente. Esta sesión solo dispone de un contexto GPT-6; no hay runtime de subagentes para producir dos evaluaciones independientes de Impeccable ni una revisión independiente de Emil Design Eng. Se inspeccionaron evidencias y código, pero no se atribuye una segunda aprobación a la CI.

## Identidad y resultado de la ejecución

- Repositorio: rc3dl/P.P.S
- Rama: main
- SHA exacto revisado: adccecbe80a55c70717f7b94348d9ecdca6c4d33
- Workflow: P.P.S Skills and Quality Audit
- Run: #933, ID 49495219015, attempt 1.
- Resultado: success, 11/11 jobs; complete_audit=true, candidate_eligible=true, diagnostic_only=false.
- Candidate Validation descargó y verificó independientemente el ZIP y sus pruebas positivas/adversariales. No se ejecutó Deploy, no se creó deployment y no se publicó el candidato.
- App Quality: 73/73 pruebas E2E aprobadas; 24/24 pruebas unitarias aprobadas; 68 escenarios visuales ejecutados.
- Memoria visual: 65 baselines limpios, 261 capturas y 3 decisiones REVIEW_REQUIRED. Por tanto, no describir el resultado como 68/68 baselines limpios.
- Paquete GPT-6: pps-gpt6-review-packet-933, artifact 16857867244, digest sha256:665d40393dda2c91dc48035c8104a5d799f5ce935a5d23ebeddeaeba923721a7.
- Memoria visual: pps-visual-baseline-memory, artifact 16858181142, digest sha256:cd2281d3a25f1c5a9d673b5aa342a4f2e149292d24a7236b522a5ebcfa9b03ea.
- App Quality evidence: artifact 16857138008, digest sha256:b49679134d6b51c950a94eb8fee06cd9c5d831da220681e0526a82da03781a6c.
- Skills probe evidence: artifact 16857129499, digest sha256:dd234362ef252d8bc61e26b2ce96d344c78828137c3f53cd09c997be37bf22ab.
- Candidate: pps-pages-candidate-933, artifact 16857533785, digest sha256:169850c31c99334963b06da9867545611f954b5b1ee406b0ca593fc8d83bfe32.
- Build de origen: pps-app-dist-933-attempt-1, artifact 16857756211, digest sha256:6273681048616b173e82c86a1bdbda2c5c491de2b1e2c30e2dc48dbf3f706763.

## Inspección visual y adjudicación de hallazgos

### Design Taste

El reporte registró 27 hallazgos: 3 secuencias intencionales, 16 no aplicables a la estructura real del producto, 4 que requerían juicio humano, 1 falso positivo, 1 que requería medición y 2 avisos de diseño.

Los cuatro casos revisados manualmente no justifican cambios:

- hero-fill en 768px: el siguiente bloque editorial asoma por el borde inferior, pero no corta un control ni contenido esencial.
- button-styles en 390px: el enlace secundario y el CTA dorado tienen jerarquías distintas deliberadas.
- heading-scale en 390px: los tamaños distinguen correctamente el título de sección del título de tarjeta.
- copy-length: el texto visible no satura el hero; el conteo heurístico incluye etiquetas y controles.

Los falsos positivos de estructura .wrap y secciones 100vh no se aplican a la arquitectura actual. No rediseñar estas superficies.

### Impeccable

El detector señaló el borde superior dorado de 5px en .canyon-auth-card. Se conserva: el plan aprobado 003 lo especifica como sustituto estático de una franja animada. No modificar una decisión documentada para satisfacer una heurística genérica.

No se pudo ejecutar la doble evaluación independiente exigida por el flujo Impeccable. La advertencia queda adjudicada como decisión aceptada, no como aprobación doble.

### CLS / Fix Layout Shift

Se midieron 13 escenarios de carga en frío, con caché desactivada, red lenta y CPU 4x, principalmente a 390px y 1440px.

- Máximo: CLS 0.076504 en guest-admin-gateway-390.
- Otro caso cercano: 0.076477 en guest-admin-gateway-welcome-seen-390.
- Votaciones: máximo 0.073521 en escenarios de 390px.
- Ningún caso superó 0.1.

Se inspeccionaron los videos de gateway y votaciones. Los mayores desplazamientos coinciden con la transición de estado de acceso pendiente a acceso resuelto y con el bloque superior de votaciones. No se justifica un parche de CSS sin una reproducción controlada del estado inicial y la secuencia completa. Esta medición no cubre todas las rutas, interacciones, pestañas ni todos los flujos de staff; la Skill Fix Layout Shift sigue parcial y requiere ampliar cobertura antes de declararse completa.

### Canvas y movimiento

El benchmark de Canvas se ejecutó con CPU 4x en 390, 768 y 1440px:

| Viewport | Canvas API p95 | Callback RAF p95 / máximo | RAF interval p95 | Long tasks / máximo | Draws animados fuera de viewport |
|---|---:|---:|---:|---:|---:|
| 390px | 1.4ms | 2.2 / 3.3ms | 50ms | 14 / 54ms | 0 |
| 768px | 1.5ms | 3.3 / 3.6ms | 116.7ms | 51 / 113ms | 0 |
| 1440px | 2.4ms | 5.6 / 6.3ms | 183.4ms | 29 / 191ms | 0 |

No se registraron Long Animation Frames ni problemas de ciclo de vida del Canvas. Las tareas largas observadas son de ventana y no están atribuidas al callback de Canvas. Con movimiento reducido se registraron cero draws animados; el único redraw estático observado en desktop ocurrió al cambiar la preferencia. Mantener Canvas; no hay evidencia para eliminarlo. La prueba física en teléfonos de gama baja sigue pendiente.

### Movimiento y oportunidades

- No se encontraron transition: all, scale(0) ni una curva ease-in independiente en las hojas de estilo inspeccionadas.
- Se eliminaron definiciones keyframe duplicadas y reglas antiguas ya sustituidas (pageEnter, menuReveal, pps-canyon-enter) en el commit de limpieza. Las declaraciones efectivas posteriores se conservaron; no se rediseñó el movimiento.
- La navegación de categorías y las tarjetas públicas mantienen el presupuesto de 180ms y 2px; el feedback de presión se mantiene breve.
- La animación de bienvenida es de una sola aparición por sesión; no se propone añadir loops a navegación, categorías ni votación.
- No se encontró una oportunidad nueva que superara los filtros de frecuencia, propósito, movimiento reducido e interrupción. No se crea un plan 004.

La revisión review-animations queda BLOCKED / partial: el inventario, benchmark, pruebas de interrupción disponibles y capturas estáticas se revisaron, pero faltan filmstrips sincronizados de movimiento normal/reducido y una revisión independiente. No emitir veredicto final de aprobación de motion.

## Ledger de Skills seleccionadas

Los hashes siguientes son los SHA-256 de los SKILL.md originales fijados en el bundle verificado de #933. La presencia en el bundle o la ejecución CI no equivale a lectura/aplicación semántica.

| Skill | SHA-256 de SKILL.md | Estado de esta revisión |
|---|---|---|
| frontend-design | d91970639e9f5c37682ac7ab60094d35f1c7c1f38d731bd56396563aee10c1d3 | READ-AND-APPLIED: se preservó el mundo visual existente; no se pidió una superficie nueva ni un rediseño. |
| impeccable | a11f791e6224801ce30ccc89ddb29f988634bd5fa91b46b61538a40397893343 | BLOCKED / degraded: SKILL y referencias de crítica leídas; no hay dos subagentes aislados ni CLI local, por lo que no existe Assessment A independiente ni aprobación doble. La decisión del borde se contrastó con plan 003. |
| design-taste-frontend | 0c7a5852a5217be79cab422c6d58329b776f0c25bd6da8a7a01707ce75be6206 | BLOCKED: toolkit ejecutado por CI y cuatro hallazgos revisados; lectura semántica completa del Skill pendiente. |
| web-design-guidelines | 360b1240acfffa95e76373db9f837a1f28aba8f6d4c361e3d588be0eaefaa070 | READ-AND-APPLIED en el alcance inspeccionado; revisión completa con lector de pantalla/dispositivo físico pendiente. |
| break-ui | 350dec2a6b65dfa36d247e2d7091cb8a9fd121254b0a9a6f11f54c04f3de0683 | BLOCKED: probe CI aprobado; lectura y adjudicación semántica completa pendiente. |
| fix-layout-shift | b94972d62d55869c9ca6c69bcc24f5f00f5d8bd21051f6f76fab54cf46c39d87 | BLOCKED / partial: 13 escenarios de carga en frío; faltan rutas y flujos completos. |
| mobile-native | 153a52f33f1dbe992404a05139616fb9e1c227fee4e81d5a0513780a5caf0331 | BLOCKED: emulación Chromium aprobada; falta prueba física iOS/Android. |
| improve-animations | d85710d9046371d32fe11f7694ddea7f28d3af92bccf50dd0bb13f11626befb4 | READ-AND-APPLIED: Skill, auditoría y plantilla de plan leídas; revisión read-only y decisiones registradas. |
| find-animation-opportunities | ad03701cf21e0400f6f207ba30e4deed5258a77fb5f649e41bded6efdcdad3d4 | READ-AND-APPLIED: no surgieron oportunidades nuevas que pasaran los filtros. |
| animation-performance | dbe7b3e2291ca5aeab851f846d5de8a10792e8f191f77c64e9b2c957c529fea0 | BLOCKED / partial: benchmark revisado; lectura completa de Skill pendiente. |
| interrupt-ui | b59edeb59f36e892500a279f3cc51f5b5ef4ed227ebfc3e63b223ac97eecc906 | READ-AND-APPLIED en hover de tarjetas; cobertura de todos los diálogos/menús/estados pendientes. |
| review-animations | 1b883627bc5b1fc7ed0b37dd5277ca37195b678e0474429af91129a179235d2f | READ-AND-APPLIED como gate; veredicto BLOCKED hasta filmstrips y revisión independiente. |
| emil-design-eng | 4227d85116f3aedbfaf59bead116ce21dbb7071d5134551ae8cca5dc2a52c6a8 | BLOCKED: no existe segundo revisor independiente en este entorno; lectura completa pendiente. |

## Próximos pasos autorizados por el prompt

1. Añadir verificación E2E explícita de planes 001 y 002; el siguiente commit incorpora ambas pruebas.
2. Hacer que skills-probes genere el plan exacto mediante plan-task-skills.mjs, ligado a branch y SHA; no tratar el plan como ejecución.
3. Completar la lectura de Skills y recursos marcados BLOCKED.
4. Ampliar CLS a rutas de staff y flujos post-interacción, y capturar filmstrips normal/reduced para motion.
5. Probar en dispositivos físicos cuando haya un dispositivo disponible.

Conclusión: #933 está aprobado por CI y su candidato es elegible técnicamente. Flow D no está aprobado semánticamente; no autoriza publicación ni deployment.


## Addendum — plan y validación #934

El planificador original se ejecutó dentro de skills-probes sobre el SHA exacto de #934:

- Task ID: c32111886559c02866b6
- Task SHA-256: a47575ded0b5c62fdd8d545f6b6631d991129697498341cd41c3974a6fb260a9
- Branch / starting HEAD: main / 35870012552bd48133c2b1f328e3e72488f4b021
- Estado: ready; workflow seleccionado: D; 13/28 Skills seleccionadas; 12 pasos; semantic_review_required=true; fallback_used=false.
- Plan JSON SHA-256: b89d82685fa5200affa89c82c40a3e2b0e06129872b3a148f39337e7606e2e1c
- Artifact: pps-evidence-skills-probes-934-attempt-1, ID 16859970226, digest sha256:363a2a32255138bfd1acc8b850f2641a9303d01672e80698a8cccaf0c96d7cf1.

El intento #934 no fue una auditoría completa: complete_audit=false y candidate_eligible=false. App Quality tuvo 74 pruebas E2E aprobadas y 2 fallidas, ambas en el test de invitado añadido para scroll; el fixture no incluía status=open y Votaciones filtró correctamente. La prueba de primera aparición de Resultados pasó en cinco viewports. La prueba preexistente de movimiento reducido pasó y verifica ambas APIs. Las 24 pruebas unitarias pasaron. Skills Probes y el planificador pasaron. Candidate Validation quedó skipped; no se generó candidato ni deployment.

El test redundante de invitado se elimina en el siguiente commit. No se modifica el filtro de la aplicación. Los planes 001 y 002 quedan verificados por las pruebas existentes/aprobadas de #934.

Questions skipped: no se requiere una decisión visual del propietario para retirar el test redundante; la aprobación semántica independiente y la prueba física siguen pendientes.
