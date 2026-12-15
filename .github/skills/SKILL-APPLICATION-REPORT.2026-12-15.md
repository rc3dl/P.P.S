# P.P.S — Skills Application Report · 15 de diciembre de 2026

## Identidad de la tarea

- **Tarea:** auditoría visual integral y corrección de defectos reales de interfaz en el producto P.P.S.; preservar superficies limpias y la identidad institucional azul/dorada.
- **Repositorio:** `rc3dl/P.P.S`
- **Rama de destino:** `main`
- **HEAD inicial de este bloque:** `8e45bd2bcfec22abea8036d30512e11176433406`
- **Plan de Skills:** `b29a8eb2cba01bc038e9`
- **SHA-256 del plan:** `a47575ded0b5c62fdd8d545f6b6631d991129697498341cd41c3974a6fb260a9`
- **Selección:** workflow D, 13 de 28 Skills del manifiesto.
- **Bundle verificado de CI:** run `49670291843`, attempt 1, artifact `16941835016`, `pps-skills-bundle-957-attempt-1`, digest `sha256:e9253834b8facc3b9dbda74efe0276570c1e8a5c94651544a617b139ef166b61`.
- **Final HEAD:** corresponde al commit que contiene este informe; su identidad exacta se registra en los metadatos Git y en el workflow de CI asociado. No se copia un SHA anticipado dentro de un archivo que forma parte del propio commit.

## Aplicación de Skills

Los hashes siguientes corresponden a los recursos originales del bundle verificado. «Aplicada» significa que se leyó el recurso requerido y su método influyó materialmente en la revisión, la corrección o la decisión documentada; no significa que cada Skill haya exigido cambiar código.

| Skill | Estado | Fuente fijada | Recursos requeridos leídos (ruta → SHA-256) | Aplicación y límites |
|---|---|---|---|---|
| `impeccable` | `read-and-applied` | `pbakaus/impeccable@576d05a77ec2ef4751301f5d1d557880b3234391` | `SKILL.md` → `a11f791e6224801ce30ccc89ddb29f988634bd5fa91b46b61538a40397893343`; `scripts/impeccable` → `417cb5fa7833da0c4e5342a5b7ee50df9e6eda406983f4410eff88ac3ec57f1a`; `scripts/engine-checksums.txt` → `0f62be98c57525e90bf2775264b24c0fb2d672359c44b904893b1aed03df0a6e`; `reference/craft-floor.md` → `af89bf8e7209a4b35dec426ccab416cab543bd84740b729c42c10e309a6999bc`; `reference/audit.md` → `2a6e4065324cf78ac8ab1ae70f50475bf557253eb8ab571479e8f945578db256`; `reference/critique.md` → `fdb3bfcb8620895b112ed39d9b7096f1ca4471c4bdc0fc2f60cce132db1fb7eb` | Se ejecutaron contexto y detectores de origen en código, móvil y escritorio. Se conservó la franja dorada estática de 5px de la tarjeta de acceso como rasgo de marca, no como error automático. Revisión en un solo contexto; no había herramienta de subagentes independiente. La instalación era v4.13.8; v4.13.16 estaba disponible y no se actualizó durante esta campaña. |
| `design-taste-frontend` | `read-and-applied` | `Leonxlnx/taste-skill@952435f63acece7d2fcb4b4d3c1786c1c43603e0` | `SKILL.md` → `0c7a5852a5217be79cab422c6d58329b776f0c25bd6da8a7a01707ce75be6206`; `scripts/gate.mjs` → `f5b9b70ea93dbbbff73e9df72259385573d37b97f2634f258bf5954ed993fd4c`; `scripts/consistency.mjs` → `080b835e99353f63650f8966813d735f142293119cd371c554b66a1effc5e3da`; `scripts/copy-lint.mjs` → `1d9238959378867f24fdc232279c8526fe985aa09435d36ad745c0573b646bdb`; `assets/layout/check.mjs` → `bd05a54bad447084278aa728164ef0b7ff0a82164f704cabc9b5bde4fedf4d5d`; `references/motion.md` → `d7bc6fe01cab8a1c1e921309291828c68f875a25907317279842cf306391c373` | Se ejecutaron consistencia y copy-lint originales. El informe de consistencia devolvió 28 observaciones (17 FAIL, 11 WARN); se preservó el resultado bruto y se clasificó sin ocultarlo. Copy-lint devolvió cero hallazgos. El checker de layout de Taste no se ejecutó: exige `.wrap` y `sections[]`, que no forman parte de la arquitectura React/grid de P.P.S.; se usó el contrato nativo de P.P.S. que mide el DOM real. |
| `web-design-guidelines` | `read-and-applied` | `vercel-labs/agent-skills@18e8440f8e9eebe072fe1617bf19af957e942a97` | `SKILL.md` → `360b1240acfffa95e76373db9f837a1f28aba8f6d4c361e3d588be0eaefaa070`; `references/command.md` → `d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234` | Revisión semántica de estructura, foco, teclado, navegación, contraste, reduced motion, touch y estados asíncronos. Hallazgo confirmado: reglas `:hover` administrativas fuera de la media query de puntero fino; se corrigen y se añade regresión touch. |
| `break-ui` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `350dec2a6b65dfa36d247e2d7091cb8a9fd121254b0a9a6f11f54c04f3de0683`; `CATALOG.md` → `80522dcc81039bf317bce5adcb7b499e9d9da3c98952abb4dfb34ba6c1c32360` | Pruebas sintéticas de datos largos/extremos, vacíos, contadores, tarjetas y estados; 7 E2E del bloque Break UI + Flow D pasaron en el SHA anterior. |
| `fix-layout-shift` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `b94972d62d55869c9ca6c69bcc24f5f00f5d8bd21051f6f76fab54cf46c39d87`; `CATALOG.md` → `f283431a0660940023155c79b1d09257567083a3ad64cc8be68e98d2972ffd05` | Auditoría fría/lenta en 14 casos; máximo CLS 0.031759, umbral de revisión 0.1 y cero casos marcados como review-required. El desplazamiento medido en Owner overview ocurre al montar el shell autenticado (topbar/footer), por debajo del umbral. No se añadió una corrección especulativa. |
| `mobile-native` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `153a52f33f1dbe992404a05139616fb9e1c227fee4e81d5a0513780a5caf0331` | Se mantienen 16px en controles de texto, viewport-fit, safe areas, `touch-action: manipulation`, feedback `:active` y ausencia de hover pegajoso. La prueba ampliada analiza ambos CSS y navega al panel Owner en emulación táctil. No sustituye prueba en dispositivo físico. |
| `improve-animations` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `d85710d9046371d32fe11f7694ddea7f28d3af92bccf50dd0bb13f11626befb4`; `AUDIT.md` → `90312d201cd8ce7dc8add4147570cd47cdb6c901e9980951d9f7b4851b738524`; `PLAN-TEMPLATE.md` → `e25250c49937e183cca5bc42a057d9f5407a0cacd30d0aad1a4b6d59d7b2a844` | Auditoría de inventario en modo solo lectura; no se mezcló con la fase de implementación ni se cambió código desde este paso. |
| `find-animation-opportunities` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `ad03701cf21e0400f6f207ba30e4deed5258a77fb5f649e41bded6efdcdad3d4` | Se evaluaron cambios de categoría, navegación, tarjetas y feedback. Decisión: no añadir crossfade/stagger a una navegación frecuente que ya actualiza la categoría y su estado activo inmediatamente. Se evita animación decorativa redundante. |
| `animation-performance` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `dbe7b3e2291ca5aeab851f846d5de8a10792e8f191f77c64e9b2c957c529fea0` | Benchmark Canvas 2D en Chromium con CPU ×4: API p95 0.8/1.2/1.4ms y callback rAF p95 1.4/2.6/3.4ms (móvil/tablet/escritorio); cero Long Animation Frames. Los long tasks agregados de tablet/escritorio no se atribuyeron al dibujo Canvas. El informe no mide GPU, batería ni móvil físico. |
| `interrupt-ui` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `b59edeb59f36e892500a279f3cc51f5b5ef4ed227ebfc3e63b223ac97eecc906` | E2E comprueba interrupción/reorientación de transiciones de tarjeta en 30% y 70%, sin retrasar el estado funcional. |
| `review-animations` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `1b883627bc5b1fc7ed0b37dd5277ca37195b678e0474429af91129a179235d2f`; `STANDARDS.md` → `2d2c28e9fe98dd55a879bafa1684827c812eb31f6b63fe578141d3978ddc664e` | **APPROVE para el sistema de movimiento revisado**: entradas puntuales, hover/press reducido, estado inmediato, pausa de Canvas al reducir movimiento o salir del viewport e interrupción probada. No se aprueba añadir motion nuevo. Revisión en un solo contexto; no hay segundo agente independiente ni medición en teléfono físico. |
| `emil-design-eng` | `read-and-applied` | `emilkowalski/skills@8660acef2380863cd8a6f40febd208e4f396d0d2` | `SKILL.md` → `4227d85116f3aedbfaf59bead116ce21dbb7071d5134551ae8cca5dc2a52c6a8` | Revisión final de jerarquía, densidad, ritmo, touch/hover y coherencia en capturas reales; prioriza arreglar divergencia de iconos y estados touch y no rehacer páginas que ya están bien. |
| `frontend-design` | `read-and-applied` | `anthropics/skills@c82f95bc9d46711013adb11f692bcd915f559ce0` | `SKILL.md` → `d91970639e9f5c37682ac7ab60094d35f1c7c1f38d731bd56396563aee10c1d3`; `LICENSE.txt` → `0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594` | Se aplicó como contexto visual de refinamiento sobre un producto existente: conservar identidad azul/oro, componentes y jerarquía; no sustituirlos por un sistema genérico ni rediseñar superficies limpias. |

## Hallazgos y decisiones

| Hallazgo | Evidencia y decisión | Cambio |
|---|---|---|
| El selector administrativo de categorías duplicaba ilustraciones simples distintas de las de Votaciones/Resultados. | Comparación de `desktop-1440-admin.owner.proposals` con `desktop-1440-voting.student.prenda` y `desktop-1440-results.student.prenda`; la ilustración central de la app es `CategoryArtwork` SVG. | El panel Propuestas reutiliza el SVG compartido para Prenda, Nombre e Ideas libres; test verifica los tres SVG y su geometría. |
| Hover administrativo no estaba limitado a punteros finos. | 27 reglas `:hover` en `AdminDashboard.css` podían afectar pantallas touch. | Cada regla queda bajo `@media (hover: hover) and (pointer: fine)`. La regresión analiza los dos CSS y comprueba el nav Owner en touch. |
| El copy de acceso debe contener U+00A0 real entre «tu» y «correo». | La regex anterior aceptaba cualquier whitespace y no verificaba ese requisito. | E2E comprueba el carácter inseparable literal. |
| Jerarquía de Inicio, CTA de cierre y diferencia Votaciones/Resultados. | Revisadas capturas 320, 390, 768 y 1440; las diferencias responden a login prioritario, acción secundaria de cierre y propósito (participar vs. consultar recuento). | Sin rediseño; preservar orden, contenido y composición. |
| CTA «Acceder con Google» marcado por copy-lint. | El detector usa lista de verbos inglesa; «Acceder» y «Enviar» son infinitivos españoles válidos. | Falso positivo documentado; no cambiar etiquetas para complacer regla inglesa. |
| Canvas marca 483 formas/s en heurística de geometría. | Benchmark dedicado mide coste de API/callback; es bajo en Chromium emulado y no hay Long Animation Frames. | Se conserva la escena de marca, con reduced-motion y pausa offscreen; el dispositivo físico sigue pendiente. |
| Layout Taste exige `.wrap`, una sección por pantalla y headings únicos a nivel plantilla. | No corresponde al DOM React/Grid de P.P.S. El contrato nativo comprobó 7 anchos sin overflow, contenido cortado, solapamiento ni error. | Checker de layout Taste marcado no aplicable; no deformar arquitectura ni elevar falsos positivos a defectos. |

Las 28 observaciones originales de Design Taste permanecen intactas. Resumen de clasificación preservado: 1 falso positivo, 3 secuencias intencionales, 5 observaciones que conservan la etiqueta de revisión humana, 1 medición requerida, 2 consejos de diseño y 16 reglas no aplicables a la estructura de P.P.S. La revisión visual de esta sesión confirma las decisiones de secuencia y los no aplicables, pero no borra esos cinco flags del informe fuente.

## Inventario de movimiento revisado

| Superficie | Comportamiento observado | Decisión |
|---|---|---|
| Ruta pública | Entrada puntual `page-transition`, 220ms, transform/opacity. | Mantener; no retrasar carga ni actualización. |
| Inicio / tarjeta de acceso | Entrada puntual de contenido y card, 260ms; acento dorado superior estático. | Mantener; no añadir bucle ni will-change persistente. |
| Tarjetas del hub | Hover fino y elevación reducida; press global de 110ms. | Mantener; en móvil no se aplica hover. |
| Cambio de categoría en Votaciones/Resultados | Cambio de estado inmediato y marcador activo; ilustración estática. | No añadir crossfade ni stagger a una navegación frecuente. |
| Resultados / barras | Barra expresa porcentaje publicado real. | No animar recuentos como si fueran cambios nuevos de voto. |
| Bienvenida / Canvas | Escena temporal, detenida con reduced motion y cuando queda offscreen. | Mantener condicionada; validar posteriormente en dispositivo físico de gama baja. |
| Panel administrativo | Hover visual para mouse en reglas de la hoja CSS. | Restringido a `hover:hover + pointer:fine`; touch conserva press feedback. |

## Verificación con evidencia

### Auditoría #957 del SHA inicial de este bloque

- Workflow full, run `49670291843`, attempt 1: **success** en los jobs de seguridad, integridad de Skills, contratos de base de datos, build, App Quality, Skills Probes, KGE, Graph Explorer, candidate-validation y finalize-review.
- App Quality: **77 E2E pasados**, cero fallos; cobertura visual registrada **PASSED_CLEAN 68/68**.
- Skills Probes: Flow D registró los resultados descritos, sin errores bloqueantes; la propia automatización dejó etapas instruction-only como `agent-review-required` porque no convierte automáticamente un probe CI en revisión humana.
- Candidate Validation: candidato verificado, artifact `pps-pages-candidate-957`, ID `16939804310`, digest `sha256:e3be3196c200d1fd1107f8afaa512a8843ab0bf7e86098248cd62bb3d0785808`. Es un candidato técnico, no un despliegue ni aprobación de publicación.
- El cambio de hover de este informe y su test de Owner touch deben quedar cubiertos por la nueva ejecución de Actions del commit que contiene este informe.

### Comprobaciones dirigidas

- Break UI + Flow D motion: 7 pruebas pasadas en el SHA anterior; incluye cambios de estado, presupuesto de 180ms/2px y reorientación a mitad de transición.
- Mobile Native anterior: 1 prueba pasada; la versión de este commit amplía análisis a ambos CSS y sesión Owner touch.
- Contrato nativo de layout: 7 viewports (1440, 1024, 768, 430, 390, 360, 320), sin overflow, contenido cortado, solapamientos ni issues.
- CLS: 14 casos, 0 review-required, máximo 0.031759 con umbral 0.1.
- Canvas: móvil 390 API p95 0.8ms / callback p95 1.4ms; tablet 768 1.2ms / 2.6ms; escritorio 1440 1.4ms / 3.4ms; 0 Long Animation Frames. El reporte de benchmark advierte que no mide GPU/batería ni un dispositivo físico.

### Comprobaciones pendientes por límite de entorno

- No se probó en un teléfono físico iOS/Android; la emulación móvil no sustituye hardware real.
- La medición de Canvas debe repetirse en un dispositivo físico de gama baja antes de release si se requiere garantía de batería/GPU.
- No hubo dos evaluadores independientes: esta revisión semántica es de un solo contexto. La automatización conserva esa limitación.
- No se actualizó Impeccable v4.13.8 a v4.13.16; la versión fijada del bundle se mantuvo intacta para conservar integridad y reproducibilidad.

## Evaluación final

- Skills seleccionadas: 13/28; todas las instrucciones y recursos obligatorios indicados se verificaron por pin y SHA-256.
- Skills aplicadas materialmente: las 13 de la matriz anterior; herramientas originales ejecutadas cuando la Skill era executable-toolkit y compatible.
- Cambios: ilustración de categorías compartida en el selector administrativo; NBSP exacto probado; reglas hover admin compatibles con touch y regresión Owner mobile; este informe.
- Sin cambios en datos, permisos, lógica de votos, Supabase remoto, secrets, GitHub Pages, settings ni despliegue.
- El estado CI de las etapas instruction-only sigue separado de esta revisión escrita; el informe no falsifica un estado `complete` del runner ni presenta un candidato como publicado.
