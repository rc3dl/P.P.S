# Crear una página trabajando en GitHub

Para ChatGPT con el complemento de GitHub. Las reglas de diseño están en [KIT.md](KIT.md); léelo primero y completo.

1. Trabaja solo en la rama que te diga el propietario. Nunca escribas en `main`: ahí vive otra aplicación y cada cambio se publica.
2. Sigue los pasos 1 y 2 del kit (datos y plan) en el chat y espera el "ok".
3. Crea un solo archivo: `paginas/NOMBRE-DEL-NEGOCIO/index.html`. No muestres el código en el chat. No toques otros archivos.
4. Al guardar, GitHub Actions ejecuta "Revisar páginas": abre la página en celular y computadora y anota los fallos. Espera a que el propietario diga "revisa" y lee el resultado del último commit.
5. Si falló, corrige el mismo archivo solo en lo que indica la lista. Máximo 3 rondas; si algo sigue fallando, dilo.
6. Termina con el enlace al archivo, los datos entre corchetes que faltan y el resultado real de la revisión. Si no pudiste leerla, dilo.

No abras pull requests, no fusiones ramas y no cambies la configuración del repositorio.
