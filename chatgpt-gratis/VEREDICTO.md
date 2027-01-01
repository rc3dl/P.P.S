# Veredicto: la nota se demuestra, no se opina

Quien hace una página la perdona. Por eso tú contestas preguntas con pruebas y **GitHub calcula la nota** ("Calcular nota", en Actions, unos segundos). Un "no" honrado nunca es un fallo: dice qué arreglar. Un "sí" sin prueba, sí lo es.

Guarda `paginas/NOMBRE/veredicto.md` así, con las capturas abiertas:

```
Juez: mismo chat
Objeto a ciegas: reloj de pared con péndulo y caja estrecha

## Lo pedido
- P1 · sí · computadora-vista1 · la mesa está bajo la ventana y la luz entra por la izquierda
- P2 · no · celular-vista2 · el borde del botón es dorado y dijo «nada de dorados»

## Dibujo
- D1 · sí · dibujos B1 · en pequeño se distinguen la esfera redonda y el péndulo colgando debajo
- D2 · sí · dibujos A1 · foto 0.45, dibujo 0.47: la caja es igual de estrecha

## Página
- Propia · 4 · computadora-vista1 · la pieza gastada junto a la nueva solo la enseña este taller
- Profesional · 4 · computadora-vista2 · frente a https://web-real.com, la guía responde la duda y la otra solo lista servicios
```

Van todas: cada P de la ficha, D1 a D8 (las ocho pruebas de ILUSTRACION.md, en orden) y Propia, Clara, Coherente, Cuidada, Honesta y Profesional. Si no hay dibujo, escribe `Dibujo: no hay` y quita D1 a D8.

**Cada línea:** respuesta, captura donde se ve y lo que se ve, con su sitio. Una prueba distinta para cada una.

**Cómo se decide:**

- Cumplir a medias es **no**. Si la prueba necesita "casi", "aunque", "pero" o "no se puede medir", es no.
- Juzga lo que se ve, no lo que quisiste hacer ni lo que dice el código.
- El ambiente y el atrevimiento también se demuestran: si pidió 4 de 5 y la primera pantalla se parece a otras webs de su oficio, es no. Si pidió tres animales y dibujaste uno, es no.
- Medir bien no basta: un ternero puede tener las medidas de un perro. En D1 escribe también con qué se podría confundir; si hay algo, es no.
- Busca primero el motivo para decir no. Solo si no lo encuentras, es sí.
- Si todo está hecho y solo falta algo que únicamente el dueño puede dar (su número, su dirección), responde `dato` y pon el hueco entre corchetes: `- P3 · dato · celular-vista1 · el botón está listo y muestra [TU WHATSAPP]`. No baja la nota. Una foto, una medida o un dibujo que puedes conseguir tú no es un "dato".
- D1 a D8 puntúan el **peor** dibujo de la página, no el de la portada: mira también los pequeños y cada `…-opcion` de la pieza. Si pone "cuy" y se ve otro animal, D1 es no. El mismo ser dibujado de dos maneras distintas también es no en Coherente (2 como mucho).
- D2 usa las medidas de "Revisar páginas", y comprueba que la foto enlazada es de ese objeto.

**Profesional** se decide comparando, pantalla por pantalla, con la mejor web del oficio que investigaste. Si la otra parece más cara, no pasa de 3. Si "Revisar páginas" o `piezas/resultado.md` dicen SIMPLE, no pasa de 2.

En una **web completa** mira todas las páginas en `NOMBRE-sitio.png`, recorre el camino de la visita y puntúa por la peor. Con tres señales de IA en cualquiera, Profesional no pasa de 2.

**Topes:** con una P en no, ninguna nota pasa de 3. Con un dibujo suspenso, Cuidada no pasa de 2. Un 5 es para algo que no mejorarías ni con un día más.

**APROBADA** exige todo esto: todas las P en sí (o en dato), seis D o más con la 1, 2, 6 y 8, ninguna nota por debajo de 4 y el juez en un chat nuevo.

No cambies una respuesta para aprobar: cambia la página.
