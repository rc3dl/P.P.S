# Hacer páginas web con ChatGPT gratis

## Método principal: ChatGPT trabajando en GitHub

Necesitas el complemento de GitHub conectado en ChatGPT (Complementos > GitHub). Abre un chat nuevo por cada página y pega esto, cambiando lo que va entre corchetes:

> Usa el complemento de GitHub. En el repositorio rc3dl/P.P.S, rama system-only, lee completos chatgpt-gratis/KIT.md y chatgpt-gratis/GITHUB.md y síguelos. Trabaja solo en esa rama. ENCARGO: página para [NEGOCIO Y CIUDAD]. Vende [QUÉ VENDE]. La gente debe [ESCRIBIR POR WHATSAPP, RESERVAR]. Horario: [HORARIO]. WhatsApp: [NÚMERO]. Muéstrame el plan.

1. Lee el plan. Pide cambios o escribe **ok, créala**.
2. ChatGPT guarda la página en `paginas/`. Espera unos dos minutos.
3. Escribe **revisa**. ChatGPT lee el resultado de la revisión automática y corrige.
4. Espera otra vez y repite **revisa** hasta que diga que pasó.

Cuantos más datos reales y fotos des, menos genérica sale. Para usar fotos, súbelas a la carpeta de la página en GitHub y dile los nombres.

## Sin GitHub

1. Copia todo [KIT.md](KIT.md) en un chat nuevo y escribe tu encargo debajo.
2. Guarda el código que te dé como `index.html`.
3. Abre [revisor.html](revisor.html) en tu navegador, pega el código y copia a ChatGPT el mensaje de correcciones.

Si prefieres no pegar el kit cada vez, crea un proyecto en ChatGPT y pega [INSTRUCCIONES.txt](INSTRUCCIONES.txt) en sus instrucciones. Es una versión resumida.

## Límites

- El plan gratis recuerda poco en cada chat (unos 27.000 tokens, según guías de diciembre de 2026). Por eso el kit es corto y conviene un chat por página.
- La revisión encuentra fallos medibles: letra pequeña, contraste, enlaces rotos, partes que se salen. No decide si el diseño es bonito; eso lo miras tú.
- Las páginas quedan guardadas, no publicadas en internet.
