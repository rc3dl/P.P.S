# P.P.S — Estado de trabajo

Actualización: 15/12/2026  
Repositorio: https://github.com/rc3dl/P.P.S  
Rama: main  
Último SHA integralmente auditado: adccecbe80a55c70717f7b94348d9ecdca6c4d33  
Run de referencia: #933 — https://github.com/rc3dl/P.P.S/actions/runs/49495219015

## Última auditoría integral comprobada

- Workflow: P.P.S Skills and Quality Audit.
- Run #933, ID 49495219015, intento 1, evento push.
- SHA evaluado: adccecbe80a55c70717f7b94348d9ecdca6c4d33.
- Resultado global: success, 11/11 jobs.
- complete_audit=true, candidate_eligible=true, diagnostic_only=false.
- App Quality: 73/73 pruebas E2E y 24/24 unitarias aprobadas; 68 escenarios visuales ejecutados.
- La memoria visual conserva 65 baselines limpios, 261 capturas y 3 decisiones REVIEW_REQUIRED. No describirlo como 68/68 baselines limpios.
- Candidate Validation verificó el ZIP y sus pruebas positivas/adversariales. Elegible no significa aprobado por el propietario ni publicado.
- No se ejecutó Deploy ni se creó deployment.

## Identidad del candidato de Pages

| Elemento | Identidad verificada |
|---|---|
| Artefacto candidato | pps-pages-candidate-933 |
| Artifact ID | 16857533785 |
| Digest ZIP GitHub | sha256:169850c31c99334963b06da9867545611f954b5b1ee406b0ca593fc8d83bfe32 |
| Productor | candidate-validation, job ID 152374718693, intento 1 |
| SHA productor | adccecbe80a55c70717f7b94348d9ecdca6c4d33 |
| Build de origen | pps-app-dist-933-attempt-1, ID 16857756211 |
| Digest del build | sha256:6273681048616b173e82c86a1bdbda2c5c491de2b1e2c30e2dc48dbf3f706763 |

## Paquetes de revisión y memoria visual

- Paquete GPT-6: pps-gpt6-review-packet-933, ID 16857867244, digest sha256:665d40393dda2c91dc48035c8104a5d799f5ce935a5d23ebeddeaeba923721a7.
- Memoria visual: pps-visual-baseline-memory, ID 16858181142, digest sha256:cd2281d3a25f1c5a9d673b5aa342a4f2e149292d24a7236b522a5ebcfa9b03ea.
- App Quality evidence: ID 16857138008; Skills probes: ID 16857129499; Candidate Validation evidence: ID 16857299204.
- Los artifacts de esta ejecución reportaron expiración el 14/01/2027. Comprobar disponibilidad antes de depender de ellos.

## Revisión Flow D

- Registro: docs/quality/FLOW-D-AGENT-REVIEW-933.md.
- Los 12 probes de Flow D quedaron registrados por CI; la revisión semántica no está completa.
- La revisión actual es degradada: un solo contexto GPT-6, sin dos evaluaciones independientes de Impeccable ni segundo revisor Emil.
- La inspección visual confirmó que no debe imponerse 100vh ni una estructura genérica .wrap; la franja dorada de 5px se conserva porque el plan 003 la especifica.
- CLS: 13 escenarios de carga en frío; máximo 0.076504, ninguno superior a 0.1. Faltan rutas, estados autenticados y flujos post-interacción.
- Canvas: callbacks dentro del presupuesto observado, cero draws animados fuera de viewport y cero draws animados bajo movimiento reducido. La prueba física en teléfonos sigue pendiente.

## Estado funcional representado por el código

- Registro estudiantil directo, con identidad dividida en cuatro campos y grupo institucional A–Y incluyendo Ñ; no existe aprobación manual de cuentas.
- La papeleta Student queda pendiente al insertarse; el comentario es opcional y privado. El acceso de revisión se controla mediante permisos efectivos.
- El Owner dispone de un Centro de permisos para delegar capacidades por cuenta a Admin y Co-owner. Los permisos se aplican tanto en la interfaz como en Supabase.
- El workflow de auditoría es modular; app-build es productor de apoyo y Candidate Validation solo se habilita en una auditoría completa elegible de main.

Para los detalles del producto y de autorización, consulta docs/ARQUITECTURA-Y-PERMISOS.md, docs/PRODUCTO-IMPLEMENTACION.md y docs/REGISTRO-Y-REVISION-DE-VOTOS.md.

## Límites y pendientes reales

1. Revisión semántica Flow D: terminar lectura completa de las Skills y recursos marcados BLOCKED; conseguir revisión independiente; capturar filmstrips normal/reduced.
2. Fix Layout Shift: ampliar de los 13 escenarios actuales a rutas de staff, estados autenticados y flujos post-interacción antes de aprobar la Skill.
3. Prueba física: verificar Android/iOS reales, safe areas, teclado y rendimiento en dispositivos de gama baja.
4. Backend: pruebas Auth/RLS/Storage y permisos con proyecto Supabase aislado. Esta tarea no consultó ni escribió en Supabase remoto.
5. Protección de GitHub: la API de ramas devuelve main.protected=false y el endpoint de rulesets devuelve una lista vacía. No describir main como protegido.
6. Pages y Environment: la integración disponible no permite confirmar la fuente de Pages ni los reviewers/bypass del Environment github-pages.
7. Autenticación externa: Google OAuth, URLs de Auth, plantilla OTP/SMTP y Leaked Password Protection requieren comprobación directa en dashboards.
8. Publicación: no ejecutar deploy.yml, no crear deployments y no publicar el candidato sin autorización humana explícita para el SHA y digest exactos.

## Regla de vigencia

Los SHA, runs, artifacts y conteos describen exclusivamente sus ejecuciones de origen. Para el estado operativo más reciente, usar este documento junto con el HEAD real de main, el workflow y sus artifacts; nunca reciclar un resultado anterior como evidencia del HEAD nuevo.


## Intento de validación posterior #934 — no aprobado

- SHA probado: 35870012552bd48133c2b1f328e3e72488f4b021.
- Run: #934, ID 49498527250.
- Resultado: failure; complete_audit=false y candidate_eligible=false.
- App Quality: 74 E2E aprobadas y 2 fallidas. Ambas fallas proceden del test nuevo de invitado para scroll, cuyo fixture no incluía status=open. Votaciones filtró correctamente; no se confirmó un defecto de producto.
- La nueva prueba de primera aparición de Resultados pasó en cinco anchos. La prueba ya existente de movimiento reducido pasó y verifica window.scrollTo y Element.scrollIntoView.
- Unitarias: 24/24 aprobadas. Skills Probes: success. El planificador original generó el plan Flow D (task ID c32111886559c02866b6, 13 Skills, workflow D) y conservó su SHA-256 en el artifact de Skills.
- Candidate Validation: skipped; no se generó candidato. No hubo deployment ni publicación.
- El siguiente cambio elimina el test redundante de invitado y conserva las pruebas existentes que sí cubren ambas APIs. No se modifica la lógica de Votaciones.

