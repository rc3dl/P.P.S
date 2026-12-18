# CONTEXTO P.P.S. — complemento de `PLAN_REDISENO_WEB_V2.md`

> **Todo es local:** esta carpeta, el Chrome del usuario (con Instagram ya abierto) y las herramientas instaladas en su computadora. Internet se usa libremente para investigar y consultar referencias.

> Léelo **justo después** del plan V2. Si algo choca con el plan, **gana este archivo** (ver sección 7).
> Todo lo marcado **[verificado]** salió del código, la insignia o la prensa. Lo marcado **[hipótesis]** debes comprobarlo tú.

---

## 1. Qué es esto y para quién es

- **Nombre:** P.P.S. · Promoción 2027. Plataforma web de participación estudiantil. **[verificado]**
- **Institución:** Escuela Secundaria **Pedro Pablo Sánchez** (PPS), La Chorrera, Panamá Oeste, Panamá. Fundada en **1946** (consta en la insignia). Lema de la insignia: **"Por una patria grande"**. **[verificado]**
- **Contexto local:** la prensa panameña la describe como uno de los colegios emblemáticos de La Chorrera. Comparte ciudad con otros colegios grandes (Moisés Castillo Ocaña, IPTCH, Guillermo Endara Galimany), con los que hay rivalidad y orgullo de colegio. **[verificado en prensa]**
- **Quién la usa:** estudiantes de **12.º grado** de la Promoción 2027 (votan y se registran) y el equipo de la promoción (roles `owner`, `coowner`, `admin`, que administran propuestas, votos, resultados y participantes). **[verificado]**
- **Qué hace:** registro con Google o código por correo; propuestas en 3 categorías (**Prendas, Nombres, Ideas libres**); una papeleta por propuesta abierta con comentario privado; resultados públicos publicables; panel de administración con permisos delegables. **[verificado]**
- **Cómo se usa realmente [hipótesis]:** casi todos los votantes entran **desde el teléfono**, con datos móviles y gama media. Prioriza móvil, peso ligero y claridad del paso "entrar → votar → ver resultado".
- **Sensibilidad:** son estudiantes, muchos menores de edad. La web maneja nombres, correos y votos. Esto condiciona la investigación (sección 6) y lo que puedes mostrar en pantalla.

## 2. Identidad visual de partida

Fuente principal: **`public/Insignia-promocion-2027.png`** (míralo: es la verdad visual de la institución).

| Elemento de la insignia | Lectura | Cómo puede alimentar el diseño |
|---|---|---|
| Sello circular azul marino profundo con borde dorado | Solemnidad, institución | Marino profundo como color base (más oscuro y menos "SaaS" que el azul eléctrico actual) |
| Cintas doradas con letras azul marino y la fecha **1946** | Tradición | Cintas/bandas como recurso gráfico; la cifra 1946 → 2027 como hilo narrativo |
| **Antorcha con llama** naranja-roja sobre un haz de luz | Conocimiento, "encender" | Concepto posible: *votar = encender la llama*; acento puntual de brasa |
| **Rueda alada** dorada | Progreso, movimiento | Motivo para transiciones |
| **Hormiga roja** sobre la rueda | Trabajo colectivo | Detalle de personalidad (pequeño, no mascota caricaturesca) |
| **Corona de laurel** verde | Logro, graduación | Marco de la parte de resultados y del cierre |

Paleta aproximada de la insignia (confírmala sobre la imagen): marino profundo, oro cálido, rojo-naranja brasa, verde laurel (muy poco). **[hipótesis: la web actual se aleja de esto; ver sección 4]**

Dirección semilla (a validar o descartar con tu investigación): **"institucional contemporáneo"**, es decir, serio, orgulloso y moderno a la vez, con detalles heráldicos **contenidos** (laurel, llama, cintas) en lugar de un exceso decorativo. Evita el aspecto de plantilla de aplicación genérica y también el de escudo de colegio de los años 90.

Tono de voz: español de Panamá, tuteo (la web ya usa "tú"), directo y con orgullo de colegio. Ejemplos del tono actual: "Una promoción. Muchas voces. Una decisión compartida."

## 3. Estado técnico actual [verificado]

| Aspecto | Hoy |
|---|---|
| Stack | React 19 + Vite 7 (JavaScript, sin TypeScript, sin tests). Node ≥ 22.12 |
| Backend | Supabase: Auth (Google OAuth + OTP por correo), RLS, funciones RPC y Storage de imágenes. Migraciones en `supabase/migrations/` |
| Ruta base | La web se sirve bajo la ruta **`/P.P.S/`**; rutas y recursos deben funcionar con esa base (en local usa `/`). |
| Enrutado | Por **hash** (`routeFromHash`), sin librería de rutas. Páginas: `inicio`, `votaciones`, `resultados`, `admin` |
| Tamaño del código | `App.jsx` 1.244 líneas; `AdminDashboard.jsx` 1.980; `styles.css` **5.099 líneas** (+ `AdminDashboard.css` 1.840) |
| Tipografías | Onest + DM Mono desde Google Fonts (externas) |
| Animación actual | Fondo en `<canvas>` 2D en el hero (partículas, resplandor que sigue al puntero), con soporte de movimiento reducido |
| Build | Compila bien (~3 s). Bundle principal ≈ 515 kB (146 kB gzip); el panel de admin ya está en un chunk aparte (≈ 110 kB). Aviso de Vite por chunk > 500 kB |

## 4. Diagnóstico preliminar (por qué "no se ve bien") — **comprúebalo con capturas**

Mi lectura tras compilar y ver la home en escritorio:

1. **Hero genérico:** degradado azul + tarjeta blanca de inicio de sesión a la derecha + titular grande. Es el patrón de cualquier SaaS; no dice "Pedro Pablo Sánchez" ni "1946". La **insignia, el mayor activo visual, casi no aparece** (solo en un modal de bienvenida; la marca del encabezado es un escudo con una "P" genérico).
2. **El primer contacto es un formulario.** Lo primero que ve el estudiante es "Accede", no el *por qué* ni el orgullo de la promoción. Hay oportunidad de narrativa antes del login.
3. **Azul eléctrico + amarillo limón** (`#3A52E8` / `#F4E11B`) frente al marino profundo y oro cálido de la insignia: se siente "app" y no "institución".
4. **Deuda de CSS:** el mismo archivo contiene varias capas superpuestas ("Finishing pass", "CANYON BLUE — P.P.S. edition"), **131 `!important`** y **restos de una paleta verde anterior** (por ejemplo `rgba(54,99,75…)` y sombras `rgba(31,48,37…)`) que contaminan el azul. Hay que reconstruir el sistema de estilos desde tokens, no parchear.
5. **Texto minúsculo** en muchos detalles (9–11 px en monoespaciada con mucho espaciado) → mala legibilidad en móvil.
6. **Rendimiento:** la insignia pesa **2,4 MB en PNG**; el `og:image` apunta a un **SVG** (muchas redes no lo muestran); las fuentes vienen de un servidor externo; el bundle principal es grande.
7. **Detalles de SEO/compartir:** metas sobrantes (`page-type`, `site-kind`, `data-type`), tarjeta de Twitter sin imagen real.

## 5. Alcance: qué es reemplazable y qué no se rompe

El usuario confirmó: **"todo el código es reemplazable y optimizable"**. Úsalo con libertad en la capa de presentación, y respeta estas líneas rojas:

**Reescribe sin miedo (capa de UI):** `src/App.jsx` (estructura, hero, navegación), `src/pages/*`, `src/admin/*.jsx` y todos los `.css`, componentes, animaciones, textos, estructura de páginas, tipografías, iconografía, `index.html` (metas), assets.

**Conserva el contrato (capa de datos y seguridad):**
- Nombres de tablas, columnas, funciones RPC y roles de Supabase; el flujo de autenticación (Google OAuth + OTP) y las redirecciones. Si el rediseño **exige** cambiar un contrato, hazlo solo si es imprescindible, deja una migración nueva (nunca edites las existentes), anótalo en `PROGRESS.md` y avisa en el informe final.
- Lo que hay en `src/lib/` (`supabase.js`, `permissions.js`, `vote-data.js`, etc.) puedes **moverlo, tipar o limpiar**, pero su comportamiento debe quedar igual. Los permisos se comprueban **también en la base de datos**; ocultar un botón no es seguridad.
- La ruta base `/P.P.S/` y el enrutado por hash (la web es estática y no admite rutas "limpias"). Puedes mejorar el sistema de rutas, pero debe seguir funcionando en esa base.
- Reglas de negocio visibles: **cuatro campos de nombre** (primer nombre, segundo nombre, primer apellido, segundo apellido), grupos **A–Y incluida Ñ (26 opciones, sin Z)**, **una papeleta por propuesta abierta**, comentario **opcional y privado**, resultados solo si se publican, solo las papeletas aprobadas cuentan.
- **Prohibido:** ejecutar migraciones, resets o SQL contra un Supabase remoto; escribir credenciales; añadir una clave `service_role` a variables `VITE_*`; tocar datos reales de estudiantes.

## 6. Investigación específica para este proyecto

Se aplica el plan V2 (sección D, reglas de privacidad) con estas precisiones. **Puedes usar Internet con libertad** para investigar y consultar referencias, y aprovechar la ventana de Instagram abierta en Chrome para conocer mejor la identidad, historia, actividades, promociones anteriores y estética de P.P.S.:

1. **Qué investigar en Instagram y la web** (la marca ya está identificada: no gastes tiempo en averiguarla):
   - Cuentas relacionadas con la **Escuela Secundaria Pedro Pablo Sánchez / "PPS" de La Chorrera** (oficial y no oficiales muy visibles), cuentas de **promociones anteriores del PPS** (cómo presentan sus prendas, su identidad, su "marca de promoción", sus actividades y su historia), y cualquier cuenta de la **Promoción 2027** si existe.
   - Contexto de contraste: 2 o 3 cuentas de colegios vecinos (MCO, IPTCH) y de promociones de otros colegios panameños con buena identidad. Sirve para entender el territorio visual y qué los hace diferentes; **no copies**.
   - Hashtags habituales del colegio (por ejemplo variantes de "PPS" y "Pedro Pablo Sánchez").
2. **Qué extraer:** historia y actividades del colegio, qué hicieron las promociones anteriores, colores reales usados por el colegio y las promociones, estilo de rotulación y de uniformes/prendas, tono con que se hablan los estudiantes, símbolos recurrentes (hormiga, antorcha, rueda alada, laurel), cómo se vive el orgullo de colegio, tipo de contenido que más interacción tiene.
3. **Privacidad (obligatorio, son estudiantes y muchos menores):**
   - No captures ni guardes **rostros ni nombres de personas**. Capturas solo de **gráficos de marca** (logos, afiches, diseños de prendas, portadas), y recortadas a esa zona cuando sea posible.
   - No recopiles listas de seguidores ni comentaristas.
   - **`research/ig/` se queda solo en esta computadora:** nada de Instagram se copia a `public/`, `src/` ni al resultado final.
   - No reutilices ninguna foto de personas en la web.
4. En Instagram, **solo lectura**, ritmo humano, y detente si aparece login, CAPTCHA o aviso de actividad inusual.
5. Complementa con búsqueda web libre del colegio (historia, símbolos, significado de la insignia) y sitios de referencia de calidad (colegios, universidades, promociones, productos de votación/participación con identidad fuerte).

## 7. Cambios respecto al plan V2 (esto manda)

| Fase | Cambio |
|---|---|
| **0** | Mantén `research/ig/` fuera del proyecto final (no se copia a `public/`, `src/` ni `dist/`). Comprueba `node -v` ≥ 22.12 y `npm ci`. |
| **1** | La marca ya está identificada (P.P.S.). Salta su detección. Arranca con `npm run dev`, captura en `/` (base local). Las pantallas que requieren sesión no se pueden capturar aún: ver sección 8. |
| **2** | Aplica la sección 6 de este archivo. |
| **3** | Registro del proyecto: **product** para votaciones, resultados y admin; **brand** para la portada/hero e historia. Anota el criterio en `PRODUCT.md` (una web, dos registros: define dónde manda cada uno). |
| **4** | Parte de la dirección semilla (sección 2), pero **decide con la investigación**. Resuelve: ¿el hero es narrativa + acceso (el login deja de ser lo primero)? Usa la insignia como activo principal (versión vectorial si puedes reconstruirla bien; si no, WebP optimizado). Define también el sistema para modo "votando" (limpio, rápido) frente al modo "portada" (con carácter). |
| **5** | Libertad total en UI (sección 5). Orden: tokens → portada → votaciones → resultados → admin → responsive → rendimiento. Reconstruye el CSS **desde cero con tokens** y elimina las capas viejas y los `!important`; divide los estilos por componente o por página. Divide el bundle (carga diferida del panel de administración). Autoaloja las fuentes. |
| **7** | Añade esta **lista funcional** de no regresión (con fixtures, sección 8): registro con 4 campos y grupos A–Y con Ñ; estados de login (paso 1, paso 2 de código, verificando, registrado, inactivo, staff); votar y ver confirmación; resultados con y sin publicar; navegación de admin condicionada por permisos; Centro de permisos. Y compara `npm run build` con la línea base de la sección 3. |
| **8** | Entrega también un `README.md` actualizado (la sección "Identidad visual" debe apuntar al nuevo `DESIGN.md`), una `og:image` PNG/JPG de 1200×630 y favicons nuevos. |

## 8. Cómo capturar pantallas que exigen sesión

El proyecto no tiene Supabase local y **no debes usar cuentas ni datos reales**. Para poder ver y verificar votaciones, resultados y admin:

- Crea **fixtures solo de desarrollo** (datos sintéticos de propuestas, opciones, votos y participantes) activados **únicamente con `import.meta.env.DEV`** y un parámetro en la URL (por ejemplo `?preview=votante`, `?preview=admin`). Deben **quedar excluidos del build de producción** (comprueba que no aparecen en `dist/`).
- Nunca intentes iniciar sesión con Google ni con el correo del usuario.
- Usa nombres inventados claramente falsos (por ejemplo "Estudiante Demo").

## 9. Lo que NO debes hacer en este proyecto

- Cambiar la base `/P.P.S/`.
- Quitar accesibilidad ya existente: foco visible, `aria-live` en mensajes de estado, `prefers-reduced-motion` (hay que mantenerlo y mejorarlo).
- Sustituir el contenido institucional ("Pedro Pablo Sánchez", "Promoción 2027", 12.º, La Chorrera) por texto genérico.


## 10. Asignación de modelos para Claude Code

Esta sección fija la asignación de modelos para el proyecto y prevalece sobre cualquier instrucción anterior o contradictoria de los demás documentos.

### Sonnet 5.5 — modelo principal

Identificador: `claude-sonnet-5-5`.

Sonnet comprende los requisitos y documentos centrales, investiga en web y Claude in Chrome, diseña y planifica la experiencia, implementa React/CSS/JavaScript, resuelve problemas normales, ejecuta e interpreta pruebas, coordina las fases e integra los resultados. Conserva el contexto global y actualiza `PROGRESS.md`.

### Haiku 5.5 — subagentes auxiliares

Identificador: `claude-haiku-5-5` (en la definición de un subagente puede utilizarse `model: haiku` si el alias se ha verificado).

Úsalo solo para tareas auxiliares, independientes y delimitadas: exploración de archivos/dependencias, extracción repetitiva, clasificación de referencias o componentes, lectura de logs, resúmenes técnicos y cambios mecánicos previamente especificados por Sonnet.

No crees subagentes para tareas simples o secuenciales. No delegues decisiones de arquitectura ni trabajo que dependa de mantener el contexto completo. Los informes breves tendrán hasta 300 palabras; los cambios de código deben incluir archivos afectados, descripción y verificaciones realizadas.

### Opus 5.5 — especialista por escalamiento

Identificador: `claude-opus-5-5`.

Cámbiate a Opus solo ante una decisión importante de arquitectura, un problema complejo que Sonnet no haya conseguido resolver, una contradicción técnica difícil o una evaluación visual/funcional de especial profundidad. Al resolver el asunto, vuelve a Sonnet para continuar la coordinación.

### Verificación y calidad

Comprueba el modelo principal mediante `/model` y `/status`; comprueba el modelo configurado en la definición de cada subagente. `/tasks` permite revisar tareas, pero no acredita por sí solo qué modelo las ejecutó. Los alias pueden resolver a versiones diferentes según el proveedor: prefiere los identificadores completos y verifica la disponibilidad real. Sonnet 5.5 requiere Claude Code 2.1.284 o posterior, Opus 5.5 requiere 2.1.280 o posterior y Haiku 5.5 requiere 2.1.293 o posterior; usa 2.1.293 como mínimo común recomendado.

La optimización nunca justifica reducir pruebas, accesibilidad, verificaciones ni correcciones necesarias. No existe un máximo rígido de iteraciones: termina cuando se cumplen los criterios de aceptación y no quedan defectos conocidos.
