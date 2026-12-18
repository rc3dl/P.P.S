# Informe final · Rediseño P.P.S. Promoción 2027

**Antes → después.** La web tenía un CSS de 5.099 líneas, fuentes de Google, fondo animado en canvas y una insignia de 2,4 MB. Ahora: sistema de diseño propio (`DESIGN.md`) con tokens, marino/amarillo/crema medidos de la insignia, Archivo + Atkinson Hyperlegible autoalojadas, portada con jerarquía clara (hero → 3 pasos de acceso → categorías), páginas de votación/resultados con héroe y navegación por categoría, y panel admin re-tokenizado con la insignia. Insignia en WebP (90–130 kB), favicons nuevos y og:image 1200×630.

**Decisiones clave.** Reconstruir la capa de presentación y conservar toda la lógica (auth Google + OTP, 4 nombres, grupos A–Y con Ñ, un voto por propuesta, resultados solo publicados, solo votos aprobados). Supabase, RLS, RPC y datos: sin tocar. En desarrollo el cliente ya no usa el remoto por defecto; hay un modo `?preview=` con datos sintéticos (solo dev).

**QA.** Build correcto. Lighthouse móvil (build local): Accesibilidad 100, Buenas prácticas 100, SEO 100, Rendimiento 85–96 (varía por ejecución; el JS principal ~500 kB es el límite). Impeccable detect: sin hallazgos pendientes de reglas de página. Verificado visualmente portada, votaciones, resultados, registro y admin a 375 y 1440 px.

**Qué no se pudo hacer / límites.**
- Investigación de marca con lagunas: sin cuenta oficial de Instagram identificada, sin uniformes ni referencias visuales abiertas (`research/REFS.md` es breve).
- No se probó el flujo real de Google/OTP contra Supabase (prohibido tocar el remoto); se probó con datos sintéticos.
- Pruebas manuales con teclado y en Chrome real, y viewport 768 px: no se hicieron exhaustivamente.
- Rendimiento por debajo de 90 en algunas ejecuciones; reducir el bundle (supabase-js + React) requeriría dividir código más a fondo.

**Para revisar tú.** Si se pueden usar otras imágenes de marca; el texto de la portada (inferido); que `.github/workflows/deploy.yml` sigue dependiendo de los valores por defecto de `supabase.js`. Nada está commiteado ni subido.
