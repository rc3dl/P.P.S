# AUDITORÍA (Fase 3)
Método: capturas base (4 rutas × 3 tamaños, revisé inicio en móvil y escritorio), lectura del CSS/HTML, `impeccable detect` (solo regex: 0 hallazgos, es un recuento incompleto), medición de CSS. No ejecuté `/impeccable audit` ni `critique` con LLM sobre las capturas: la evidencia medida ya fundamenta las decisiones y evita duplicar trabajo.

## 7 problemas por impacto
1. **Identidad ausente.** El hero es el patrón SaaS (azul + tarjeta blanca de login). No aparece la insignia, ni "1946", ni "Por una patria grande"; la marca del encabezado es una "P" genérica en un escudo.
2. **El login va primero.** En móvil el formulario precede al titular; el estudiante ve "Accede para participar" antes que el porqué.
3. **Paleta ajena a la insignia.** Azul eléctrico `#3A52E8`/`#1A2A8A` y amarillo limón `#F4E11B` frente a marino `#10204F`, amarillo de cinta y oro `#C8993E`. Restos de paleta verde (`rgba(54,99,75…)`).
4. **Deuda de CSS.** `styles.css` 5.099 líneas en capas ("Finishing pass", "Canyon Blue", "Audit #412…"), 102 `!important` (más 39 en admin), fuentes de 8–11 px en mono con tracking (98 coincidencias de tamaños pequeños).
5. **Legibilidad móvil.** Microtexto (kickers, pies, estados) ilegible en teléfono; jerarquía plana en votaciones/resultados.
6. **Rendimiento.** Insignia PNG de 2,4 MB; `og:image` SVG (no sirve en redes); fuentes externas de Google; JS principal de 515 kB con aviso de chunk.
7. **Metadatos y fuga de entorno.** Metas sobrantes (`page-type`, `site-kind`, `data-type`), Twitter card sin imagen; `src/lib/supabase.js` trae URL y clave remotas por defecto.

## Decisión: reconstrucción de la capa de presentación
No incremental. Reconstruir desde tokens: portada, shell, acceso, votaciones y resultados con CSS nuevo por componente; panel de administración: se conserva su estructura (1.980 líneas de JSX, uso interno del equipo) y se re-tokeniza su CSS eliminando `!important` y la paleta antigua. Lógica de datos, `src/lib/*`, contrato Supabase y enrutado por hash: intactos.
