# Librerías y galerías de código

Léelo solo si la dirección elegida pide algo que HTML, CSS y unas líneas de JS no resuelven bien. Una página excelente casi siempre usa **cero librerías**; una es normal si se justifica; dos es el máximo y solo una puede ser de efecto.

## 1. La prueba

Escribe en el diario una línea por librería: "Uso ___ porque la visita podrá ___, y sin ella ___". Después contesta. Con un solo **no**, no la uses:

1. ¿El efecto sale del oficio? (La tela de un sastre ondea; la de un contador, no.)
2. Si lo quito, ¿la página pierde significado o utilidad, y no solo brillo?
3. ¿Se ve y se entiende todo sin él, con el código apagado o en un celular viejo?
4. ¿Pesa menos que una foto grande? (mira la tabla)
5. ¿Nadie lo reconocería como "el efecto de esa librería"? Cambia color, forma, ritmo y tamaño hasta que sea de este negocio.

## 2. Ya están en el repositorio

Abre solo el ejemplo que necesites: trae el código listo y dice cuándo sí y cuándo no. Los archivos están en `paginas/librerias/`; la página los carga con `../librerias/`. No uses otras direcciones ni CDN. El `if(window...)` del ejemplo es obligatorio. Las licencias ya van con los archivos: no llevan línea en CREDITOS.md.

| Ejemplo | Para | Peso al cargar | Clase |
|---|---|---|---|
| [mapa.html](librerias/mapa.html) | varias sedes o zona de reparto | 47 KB y las imágenes del mapa | utilidad |
| [galeria.html](librerias/galeria.html) | ver fotos grandes con zoom | 23 KB | utilidad |
| [buscar.html](librerias/buscar.html) | carta o catálogo de 40 cosas o más | 10 KB | utilidad |
| [trazo.html](librerias/trazo.html) | subrayar o rodear una idea a mano | 12 KB | efecto |
| [fondo.html](librerias/fondo.html) | textura viva: tela, agua, humo, vetas | 30 KB | efecto |
| [fisica.html](librerias/fisica.html) | objetos que caen y se empujan | 26 KB | efecto |
| [secuencia.html](librerias/secuencia.html) | un dibujo que se transforma en otro | 46 KB | efecto |

Para apariciones, botones y desplazamiento usa [MOVIMIENTO.md](MOVIMIENTO.md); para objetos 3D, `escenas/objeto3d.html`. Ninguno necesita librería.

## 3. Galerías para buscar más

Si falta una pieza, elige una galería, mírala con `listar` y trae **un** archivo con `traer` (ver [COMPONENTES.md](COMPONENTES.md)). Lista completa por necesidad: [GALERIAS.md](GALERIAS.md).

## 4. Efectos que delatan una página hecha con IA

Aunque la licencia los permita, no los uses:

- Nubes de degradado violeta y azul, auroras, rejillas brillantes, estrellas o partículas unidas por líneas.
- Tarjetas que se inclinan con el ratón, bordes que giran con luz, cristal borroso, botones con destello.
- Texto que se escribe solo, letras que aparecen una por una en cada título, palabras con degradado.
- Cinta infinita de logos, números que cuentan hasta una cifra, globo terráqueo con puntos.
- Cursor personalizado, desplazamiento secuestrado, confeti sin motivo, pantalla de carga.

¿El propietario pide uno? Hazlo una vez, con sus colores, en un solo lugar y con un motivo del negocio. Si no hay motivo, dile en una frase qué harías en su lugar.
