---
name: plan-feature
description: Genera un plan de implementación en la carpeta plans/ para una nueva funcionalidad o para arreglar un bug del monorepo Resttek. Úsala cuando el usuario pida planificar, diseñar o preparar el trabajo de una feature o bug (por ejemplo "haz un plan para la issue 12", "planifica la gestión de mesas", "plan para el bug del guard de cocina"). El plan se escribe en plans/<fecha>-<num_issue>-<breve-descripcion>.md siguiendo assets/template.md, con tareas de máximo 10 minutos en TDD.
---

# plan-feature

Esta skill crea un plan de trabajo. **No implementa código**: produce un fichero Markdown que otra persona, o una sesión posterior, puede ejecutar tarea a tarea.

## Entradas

- La petición del usuario: una feature nueva o un bug.
- Opcional: número de issue. Si el usuario no lo da, busca la descripción en `scripts/issues.json` por título.

## Salida

Un único fichero en `plans/` (en la raíz del repositorio, crea la carpeta si no existe):

```
plans/<fecha>-<num_issue>-<breve-descripcion>.md
```

- `<fecha>`: fecha de hoy en formato `YYYY-MM-DD` (obtenla con `date +%F`).
- `<num_issue>`: número de la issue. Si no existe, usa `sin-issue`.
- `<breve-descripcion>`: 3 a 6 palabras en minúsculas, sin acentos ni espacios, separadas por guiones. Ejemplo: `2026-11-24-sin-issue-guard-roles-empleados.md`.

Si ya existe un plan con ese nombre, no lo sobrescribas: añade un sufijo `-2`.

## Flujo de trabajo

1. **Entender la petición.** Lee la issue o la descripción del usuario. Si es un bug, reproduce o confirma la causa en el código antes de planificar. No planifiques un arreglo sobre una causa que no has verificado.

2. **Explorar el código afectado.** Usa Grep y Read sobre los ficheros relevantes. Para barridos amplios (muchos ficheros o convenciones), puedes delegar en el agente Explore. Anota rutas con línea (`ruta:línea`) para el apartado de contexto.

   Hechos del repositorio que el plan debe respetar:
   - `packages/api` tiene tests con Vitest: `npm test` desde la raíz, o `npx vitest run <ruta>` dentro de `packages/api`. Es el único paquete con tests automatizados, así que el TDD completo solo es posible en la API.
   - Los frontales (`web-admin`, `web-empleados`, `web-clientes`) no tienen runner de tests configurado. Las tareas de frontal deben indicar cómo se verifican (compilación con `npm run build -w <paquete>`, y una comprobación en el navegador). Si la tarea exige tests de frontal, añade en "Dudas abiertas" la pregunta de si el usuario quiere configurar Karma/Jest o Vitest para Angular.
   - La API tiene dos estilos: `contexts/employee` (hexagonal) y el resto por capas (`models/`, `services/`, `controllers/`, `routes/`). Indica en el plan a cuál pertenece cada cambio.
   - Los permisos viven en `contexts/shared/infrastructure/http/middlewares.ts` (`authorize`, `restrictToOwnRestaurant`) y en `services/access-control.ts` y `services/order-item-permissions.ts`.

3. **Rellenar la plantilla.** Copia `assets/template.md` y sustituye todos los marcadores `{{...}}`. No dejes marcadores sin rellenar.

4. **Diseñar las tareas con TDD.** Reglas:
   - Cada tarea dura **como máximo 10 minutos**. Si una tarea no cabe, divídela.
   - Cada tarea tiene: fichero(s) de test, un esqueleto del test con nombres reales de funciones y datos, el comando para verlo fallar, y el cambio mínimo de código para pasarlo.
   - El orden importa: primero las piezas de dominio o de servicio, después las rutas o componentes que las usan.
   - Una tarea no debe depender de otra posterior.
   - Incluye una tarea final de verificación de extremo a extremo (comandos concretos y, si aplica, pasos en el navegador).

5. **Registrar decisiones y dudas.**
   - **Decisiones tomadas por el modelo:** cada elección que hayas hecho sin preguntar (por ejemplo, qué roles pueden hacer qué, qué estados son válidos, nombres de rutas o campos). Indica la alternativa descartada.
   - **Dudas abiertas:** lo que el usuario debe responder. Formula cada duda de forma concreta y, si hay opciones, enuméralas. No pongas aquí dudas que puedas resolver leyendo el código.
   - No preguntes al usuario durante la redacción del plan: anota la duda y sigue. Solo detente si falta un dato sin el cual no se puede ni redactar el plan.

6. **Revisar antes de entregar.**
   - Comprueba que todas las secciones existen y en este orden: Título y metadatos, Objetivo, Alcance, Contexto, Tareas, Criterios de aceptación, Decisiones tomadas por el modelo, Dudas abiertas.
   - Comprueba que cada tarea dura como máximo 10 minutos y que incluye test y código.
   - Comprueba que no quedan marcadores `{{...}}`.

7. **Informar.** Responde con la ruta completa del plan creado, un resumen de 3 a 5 líneas, y el número de tareas y de dudas abiertas.

8. **Avisar por Slack.** Al terminar, envía un mensaje al canal `curso-claude` (ID `C0CN0UV4VBQ`) con el resumen:
   - Carga la herramienta con ToolSearch: `select:mcp__slack__slack_post_message`.
   - Publica en `C0CN0UV4VBQ` un mensaje corto en español: título del plan, ruta del fichero, 3 a 5 líneas de resumen, y número de tareas y de dudas abiertas.
   - Si la herramienta de Slack no está disponible o la llamada falla, no detengas la skill: indícalo en la respuesta final y continúa.

## Idioma

El plan se escribe en español, como el resto de la documentación del proyecto. Los nombres de funciones, rutas y ficheros se mantienen tal como están en el código.
