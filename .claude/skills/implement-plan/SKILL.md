---
name: implement-plan
description: Implementa un plan de plans/ tarea a tarea siguiendo TDD (test primero, luego código mínimo) en el monorepo Resttek. Úsala cuando el usuario pida ejecutar, implementar o continuar un plan generado por plan-feature (por ejemplo "implementa el plan de la issue 12", "ejecuta plans/2026-11-30-12-gestion-mesas.md"). Al terminar avisa por Slack al canal curso-claude con un resumen.
---

# implement-plan

Esta skill ejecuta un plan existente en `plans/`. Lo implementa **tarea a tarea** y verifica cada una antes de pasar a la siguiente. No planifica: si el plan no existe o le faltan secciones, avisa al usuario y para.

## Entradas

- Ruta de un plan en `plans/`, o un número de issue o un nombre que permita localizarlo. Si hay varios candidatos, pregunta cuál.
- Opcional: a partir de qué tarea continuar (por defecto, la primera no marcada como hecha).

## Flujo de trabajo

1. **Leer el plan completo.** Comprueba que existen las secciones: Objetivo, Alcance, Contexto, Tareas, Criterios de aceptación, Decisiones tomadas por el modelo, Dudas abiertas.
   - Si hay **dudas abiertas que bloquean** una tarea, no la implementes: anótala en el resumen y continúa con las tareas que no dependan de ella.
   - Respeta las **decisiones tomadas por el modelo** del plan; si las consideras erróneas, para y consúltalo con el usuario antes de cambiarlas.

2. **Preparar el entorno.** Desde la raíz, `npm install` solo si faltan dependencias. Ejecuta `npm test` una vez para conocer la línea base: si ya hay tests en rojo antes de empezar, anótalos y no los atribuyas a tu trabajo.

3. **Ejecutar cada tarea en orden (TDD).**
   - **Rojo:** escribe el test indicado en la tarea y ejecuta el comando de la tarea. Confirma que falla por el motivo esperado (no por un error de sintaxis o de importación).
   - **Verde:** escribe el cambio mínimo de código que hace pasar el test. Vuelve a ejecutar el comando.
   - **Refactor:** solo si es necesario y sin cambiar comportamiento; vuelve a ejecutar los tests.
   - Respeta las convenciones de `CLAUDE.md`: rutas relativas de la API con extensión `.js`, errores que heredan de `AppError` (y, si es un "no encontrado", añadir su nombre a `NOT_FOUND_ERRORS`), roles en minúsculas (`manager`, no `gerente`).
   - En tareas de frontal sin tests, verifica con `npm run build -w <paquete>` y, si la tarea lo pide, con una comprobación en el navegador.
   - Si una tarea supera 10 minutos de trabajo real o se atasca, para, anota el bloqueo y pasa a la siguiente tarea independiente si existe.

4. **Verificación final.** Ejecuta los comandos de la tarea final de verificación del plan y la suite completa (`npm test`). Comprueba cada criterio de aceptación y márcalo como cumplido o no cumplido, con la evidencia.

5. **Actualizar el plan.** Marca en el fichero las tareas completadas y añade una sección `## Resultado de la implementación` con: tareas hechas, tareas pendientes o bloqueadas, tests añadidos, resultado de `npm test` y criterios cumplidos.

6. **Informar.** Responde con un resumen de lo hecho: tareas completadas de total, tests añadidos, estado de la suite, bloqueos y dudas que siguen abiertas.

7. **Avisar por Slack.** Al terminar, envía un mensaje al canal `curso-claude` (ID `C0CN0UV4VBQ`):
   - Carga la herramienta con ToolSearch: `select:mcp__slack__slack_post_message`.
   - Publica en `C0CN0UV4VBQ` un mensaje corto en español: plan implementado, tareas completadas de total, resultado de los tests, bloqueos o dudas pendientes, y la ruta del plan.
   - Si la herramienta de Slack no está disponible o la llamada falla, no detengas la skill: indícalo en la respuesta final.

## Reglas

- No hagas commits ni push salvo que el usuario lo pida.
- No amplíes el alcance: si encuentras algo fuera del plan, anótalo en el resultado en lugar de implementarlo.
- No marques una tarea como hecha si su test no pasa.

## Idioma

Mensajes, resumen y actualización del plan en español. Nombres de funciones, rutas y ficheros tal como están en el código.
