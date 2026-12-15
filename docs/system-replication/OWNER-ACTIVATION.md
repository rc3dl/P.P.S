# Activación futura y conversación inicial con el propietario

**Estado: INACTIVO.**

Este documento solo se utiliza cuando el propietario pide explícitamente exportar, empaquetar, transferir, instalar o reproducir el sistema de ingeniería asistida por IA de P.P.S. en otro repositorio.

No se activa por expresiones generales como «continúa», «optimiza», «audita», «revisa», «documenta», «arregla» o «mejora P.P.S.». Esas solicitudes pertenecen al flujo normal del repositorio original.

## Primera interacción obligatoria al activarse

Antes de analizar una exportación o preparar archivos para el destino, formula una sola pregunta abierta y espera la respuesta:

> ¿Qué quieres conseguir con la exportación de este sistema?

No presentes un cuestionario, lista de requisitos ni decisiones técnicas. No preguntes al propietario qué carpetas copiar, qué comandos usar, qué Skills instalar o cómo diseñar la arquitectura: eso lo debe investigar y resolver la IA después de entender el objetivo.

## Después de la respuesta

1. Interpreta el resultado deseado sin ampliar el alcance por cuenta propia.
2. Revisa el contexto de la conversación y el repositorio para identificar el destino si ya está indicado.
3. No hagas una segunda ronda de preguntas rutinarias. Si aún no hay repositorio destino identificado, completa la extracción/blueprint de la fuente y deja la instalación en destino pendiente; registra ese único bloqueo para que el propietario pueda indicar el destino en su siguiente instrucción.
4. Inspecciona el destino en modo de lectura antes de modificarlo.
5. Prepara una propuesta de equivalencias que explique qué capacidades se transferirán, cuáles se adaptarán y cuáles no aplican.
6. Implementa solo el alcance que el propietario pidió y para el que existan permisos.
7. Conserva el producto y las reglas de negocio del destino; el sistema de ingeniería debe adaptarse al proyecto, no reemplazarlo.
8. Entrega la evidencia y las limitaciones reales.

## Regla de autonomía

La IA debe resolver por su cuenta la inspección técnica, inventario, análisis de dependencias, clasificación de portabilidad, adaptación de rutas, CI, validadores y pruebas. No debe devolver al propietario decisiones rutinarias que se pueden deducir del repositorio o de su objetivo.

La decisión del propietario es el **resultado deseado**. El diseño técnico, la inspección del destino y la secuencia de implementación son responsabilidad de la IA, dentro de los límites autorizados. La pregunta inicial no debe convertirse en un cuestionario técnico ni en una cadena de solicitudes de confirmación.

## Protección del flujo normal

Mientras la exportación no haya sido solicitada explícitamente:
- no leer estos documentos como parte del arranque diario;
- no añadir las Skills de réplica al router habitual;
- no ejecutar scripts de exportación;
- no empaquetar ni instalar archivos en otro repositorio;
- no cambiar prompts, workflows o pruebas del producto por considerar que «algún día» se exportarán.

La existencia de esta documentación no altera el pipeline normal de P.P.S. ni lo convierte en un sistema de exportación automática.