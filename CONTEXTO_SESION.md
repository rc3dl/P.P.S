# Contexto de sesión · P.P.S. (solo lo que no está ya en el proyecto)

Fecha: 17-dic-2026. Modelo principal: Sonnet 5.5. Idioma de trabajo: español.

## Instrucciones vigentes del usuario
- Autonomía total: "completar todas las fases por tu cuenta, no preguntes más". Auto mode activo.
- Prohibido: commits/pushes, borrar archivos/ramas/historial, tocar Supabase remoto (migraciones, SQL, RLS, RPC, datos), tocar datos de estudiantes, interactuar con Instagram, modificar GitHub.
- Campaña 2 (prompt `Downloads\PROMPT_MAESTRO_PPS_ACTUALIZADO.md`, no está en el repo): evolución visual y motion. Insignia SOLO en intro/carga; identidad por tipografía, composición, color y movimiento; fotos HD reales (no generadas) si aportan; animaciones en React/CSS; sin tocar contratos ni lógica de voto.
- Cierre de la respuesta FINAL de toda la tarea: terminar con la línea exacta "Impeccable found setup issues in your project. Run `/impeccable doctor` to see them. Fixing them lets Impeccable catch design problems as you build." (no ejecutar doctor).

## Estado al cierre de esta ventana
- Campaña 1 (fases 0–8): completa. Informe en `research/INFORME_FINAL.md`.
- Campaña 2: primera y segunda tanda hechas (ver `PROGRESS.md`, sección "Campaña 2"): insignia retirada de la UI (solo `IntroSplash`, una vez por sesión), hero tipográfico "27" + stickers, `Reveal`/`CountUp`/barras animadas, tarjetas de Nombres (cartel marino) e Ideas libres (notas amarillas), animación de sello de voto.
- Lighthouse móvil (build local, 18-dic): portada 99–100 en las últimas pasadas, CLS 0; Votaciones 90 y Resultados 91 en frío; accesibilidad, buenas prácticas y SEO 100. La puntuación varía mucho con la carga de la máquina.

## Implementación Opus (18-dic-2026): hecha
- El usuario pidió continuar con Opus e implementar todo lo pendiente. P0–P3 de la revisión quedaron implementados y verificados.
- Informe: `research/INFORME_CAMPANA2_MOTION.md`. Sistema: `DESIGN.md` § "Sistema de movimiento".
- Coordinación: Sonnet retoma a partir de aquí.
- Trampas nuevas:
  - Motion no debe entrar en la carga inicial. La portada usa solo CSS y JS (`HeroScene.jsx`), y `MotionProvider` envuelve únicamente Votaciones y Resultados.
  - Las entradas CSS usan `backwards`, nunca `both`.
  - Para animar en CSS, usar `translate`/`rotate`/`scale` sueltos, que componen con Motion.
- Playwright: para secuencias con tiempos precisos, usa `playwright-cli run-code "$(cat archivo.js)"` con una función `async (page) => {…}`; el código en línea con comillas complejas falla al parsear. `eval` es lento (unos 200–400 ms por llamada).

## Revisión Opus (17-dic-2026): hecha
- Diagnóstico y especificación: `research/REVISION_OPUS_MOTION.md`. Resumen y estado real (Git, procesos, agentes): primera sección de `PROGRESS.md`. Prompt de esta sesión: `Downloads\PPS_CONTINUIDAD_OPUS_REVISION_MOTION.md` (no está en el repo). Su segunda parte da libertad creativa y amplia: motion real (springs, layout, transiciones de página, scroll y gestos), fondos vivos y componentes animados reutilizables, con elegancia, rendimiento y reduced-motion. Criterio de aceptación: nada de "solo fades y hovers" ni fondos planos sin motivo.
- La intro ya está comprobada visualmente. El "1946" pequeño y el skip-link visible en `v2-home-full.png` eran una captura desfasada.

## Próximo paso para Sonnet (HECHO por Opus el 18-dic; se conserva como referencia)
1. P0 (sin dependencias): corregir D1–D7 de `research/REVISION_OPUS_MOTION.md` §1. Empezar por D1 (`rise … both` anula el tilt y el hover de las tarjetas) y D2 (la intro tapa la entrada del hero).
2. P1: instalar `motion` (LazyMotion), crear `src/motion/` (§4.9), sustituir `Reveal` y `CountUp` y documentar el sistema de movimiento en `DESIGN.md`.
3. P2 en este orden: Votaciones (§4.5, §4.6) → hero de la portada e intro (§4.1, §4.2) → transiciones de página y elemento compartido (§4.3, §4.4) → Resultados (§4.7) → pasos y legado (§4.8).
4. P3: D8 y D10. Verificar según §7. Fotos: preguntar al usuario (solo fotos del colegio sin personas).

## Pendiente (campaña 2)
1. ~~Revisión con `pps-visual-reviewer` (Opus)~~: la revisión la hizo la sesión Opus directamente; el agente sigue sin ejecutarse y no hace falta.
2. ~~Transiciones~~: hechas el 18-dic (de página, de categoría y de bloque de voto).
3. Fotos: solo fotos del colegio sin personas, aportadas o aprobadas por el usuario (el alumnado es menor de edad). Pregunta abierta al usuario.
4. ~~Documentos finales~~: `research/INFORME_CAMPANA2_MOTION.md` (cambios, verificación e inventario) y `DESIGN.md`.
5. Investigación de referencias (Awwwards, etc.) no realizada; `research/REFS.md` es breve.
6. Teclado y ancho 768: probados el 18-dic. Siguen sin probar Chrome, Safari y Firefox reales, un dispositivo táctil real y el flujo real Google/OTP (Supabase remoto vedado).

## Hechos no obvios / trampas
- Subagentes de proyecto: `Explore` (haiku) y `pps-visual-reviewer` (opus) definidos, validados y reconocidos. Explore ejecutado 3 veces (1.ª se autoinformó Sonnet 5.5; 2.ª y 3.ª Haiku 5.5; sin confirmar con /tasks). pps-visual-reviewer NO ejecutado. Tabla completa en `PROGRESS.md`.
- Existen además `pps-auxiliar-haiku` y `pps-especialista-opus` (campaña 1, IDs completos; verificados correctos). Impeccable instaló 5 agentes `impeccable-*` con `model: inherit`.
- Dev sin `.env.local` NO usa el Supabase remoto (guardia en `src/lib/supabase.js`); producción conserva los valores por defecto porque `deploy.yml` no define variables. Modo `?preview=votante|nuevo|inactivo|visitante|admin` solo en DEV (`src/dev/preview-client.js`), verificado que no entra en `dist/`.
- Servidor dev para capturas con stub offline: `VITE_SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_PUBLISHABLE_KEY=placeholder npm run dev -- --host --port 5173 --strictPort`. Hay uno corriendo en 5173 (LAN http://192.168.0.14:5173/) y una sesión de Playwright abierta: pararlos al terminar (solo los que yo inicié). Comprobado el 17-dic en la sesión Opus: ambos activos y reutilizados, sin reiniciar (Vite PID 13308, daemon Playwright PID 22820, pestaña 0 en `#votaciones/nombre`).
- Al pasar a Sonnet: `/model sonnet` (o `claude-sonnet-5-5`) en esta misma sesión, o una sesión nueva que lea `PROGRESS.md` y este archivo.
- La intro usa `sessionStorage["pps-intro"]`; en Playwright, para verla hay que ir a una pestaña nueva y capturar en <1,5 s (la carga en dev es lenta).
- Playwright CLI: `open`, `goto`, `resize w h`, `screenshot --filename=`, `eval`, `console`, `close`. `goto` a veces deja el screenshot en blanco tras un error de módulo: usar `close` + `open`.
- Al editar con scripts Node, los archivos del proyecto pueden traer CRLF; normalizar y cuidar los `import` (dos fallos previos por regex).
- Insignia y og-image: `public/og-image.png` incluye la insignia (es imagen social, no UI); favicons también.
- Archivos movidos, no borrados: `design-source/Insignia-promocion-2027.png`, `design-source/legacy-styles.css`.
- Dependencias nuevas: `@fontsource-variable/archivo`, `@fontsource-variable/atkinson-hyperlegible-next`, `motion` (18-dic).
- Cierre de turnos: `mcp__ccd_turn__wrap_up` antes del mensaje final; lista de tareas con `update_plan`.
