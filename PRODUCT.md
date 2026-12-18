# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Votantes (inferido):** estudiantes de 12.º grado de la Promoción 2027 de la Escuela Secundaria Pedro Pablo Sánchez (La Chorrera). Entran casi siempre desde el teléfono, con datos móviles y gama media, para registrarse, votar y ver resultados. Muchos son menores de edad.
- **Equipo de la promoción:** roles `owner`, `coowner` y `admin`. Administran propuestas, revisión de votos, participantes, resultados y permisos delegables. Usan sobre todo computadora.

## Product Purpose
Plataforma de participación estudiantil: registro (Google o código por correo), propuestas en tres categorías (Prendas, Nombres, Ideas libres), una papeleta por propuesta abierta con comentario opcional y privado, resultados públicos publicables y panel de administración. Éxito: cada estudiante vota con confianza en menos de un minuto y siente que la decisión es de la promoción.

## Positioning
Es la plataforma de *esta* promoción de *este* colegio: lleva su insignia, su historia (1946) y su voz ("sanchista"). Una herramienta genérica de encuestas no puede decir eso.

## Operating Context
Votación en el teléfono, a menudo en grupo y con prisa. Resultados que se comparten por chats. Administración en escritorio. La web se sirve estática bajo `/P.P.S/` en GitHub Pages con enrutado por hash.

## Capabilities and Constraints
- Reglas de negocio fijas: cuatro campos de nombre (primer y segundo nombre, primer y segundo apellido); grupos A–Y incluida Ñ (26 opciones, sin Z); una papeleta por propuesta abierta; comentario opcional y privado; resultados solo si se publican; solo cuentan las papeletas aprobadas.
- Contrato con Supabase intacto (tablas, RPC, roles, Auth Google + OTP). Los permisos también se verifican en la base de datos.
- Prohibido tocar Supabase remoto o datos reales; las pantallas con sesión se verifican con fixtures solo de desarrollo.
- Sin decidir: colores de uniforme/promociones anteriores; cuentas oficiales de Instagram; si se puede usar alguna imagen de la marca además de la insignia.

## Brand Commitments
Nombre "P.P.S. · Promoción 2027". Insignia `public/Insignia-promocion-2027.png` (marino, amarillo/oro, rojo hormiga, laurel, llama, rueda alada, "Por una patria grande", 1946). Español de Panamá, tuteo, orgullo de colegio, sin jerga de SaaS. No cambiar textos institucionales ni datos del cliente sin anotarlo.

## Evidence on Hand
`research/BRAND.md`, `research/STYLE.md` (paleta medida), `research/PROYECTO.md`, capturas en `research/baseline/`. No hay testimonios, métricas ni fotos aptas (muestran menores). No inventar cifras de participación.

## Product Principles
1. La promoción primero: el primer vistazo transmite orgullo de colegio antes de pedir una acción.
2. Votar debe ser rápido, claro y seguro en un teléfono de gama media.
3. Privacidad de menores: ningún rostro ni dato personal en pantallas públicas.
4. Una web, dos registros: portada con carácter (brand), votación, resultados y admin sobrios y funcionales (product).
5. Lo institucional se honra con contención, no con ornamento.

## Accessibility & Inclusion
Mantener y mejorar foco visible, `aria-live` en estados, `prefers-reduced-motion`; texto normal ≥ 4,5:1; objetivos táctiles ≥ 44 px; legibilidad en teléfono (sin texto de 9–11 px).

## Registro de diseño
Portada/historia: **brand**. Votaciones, resultados, admin: **product**. Nota de proceso: el usuario pidió no hacer preguntas; los hechos de usuarios y posicionamiento son **inferidos** de CONTEXTO_PPS.md y se marcan como tales.
