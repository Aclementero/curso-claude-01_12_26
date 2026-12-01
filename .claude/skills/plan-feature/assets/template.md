# Plan: {{TITULO}}

## Título y metadatos

- **Issue:** {{NUM_ISSUE}}
- **Tipo:** {{feature | bug}}
- **Proyectos afectados:** {{api, web-admin, web-empleados, web-clientes, web-shared}}
- **Fecha:** {{YYYY-MM-DD}}
- **Estado:** borrador
- **Estimación total:** {{N tareas, ~M min}}

## Objetivo

{{Una o dos frases: qué problema se resuelve o qué capacidad nueva tendrá el sistema, y para quién.}}

## Alcance

**Incluye**

- {{comportamiento o pieza que sí se implementa}}

**No incluye**

- {{lo que queda fuera a propósito, para evitar ampliar el trabajo}}

## Contexto

- **Situación actual:** {{cómo funciona hoy, con referencias a ficheros `ruta:línea`}}
- **Causa del bug o necesidad:** {{para bugs, la causa raíz verificada; para features, la motivación}}
- **Piezas existentes que se reutilizan:** {{servicios, guards, stores, middlewares}}
- **Restricciones:** {{contratos de API, roles afectados, compatibilidad con datos existentes}}
- **Cómo se verifica:** {{tests de Vitest en `packages/api`; para frontales, pasos de comprobación}}

## Tareas

Cada tarea se hace en TDD: primero el test que falla, luego el código mínimo que lo hace pasar, y después la limpieza. Duración máxima de 10 minutos por tarea.

### T1 — {{título corto}}

- **Duración estimada:** {{≤10 min}}
- **Proyecto y ficheros:** `{{ruta/del/fichero.ts}}`, `{{ruta/del/test.ts}}`
- **Test primero (rojo):**
  - Caso: {{descripción del comportamiento esperado}}
  - Ejemplo de código del test:

    ```ts
    // {{esqueleto del test, con nombres reales de funciones y datos}}
    ```

  - Comando: `{{npx vitest run ruta/del/test.ts}}` (o la verificación manual si es frontal)
- **Código (verde):** {{qué cambiar, con el mínimo necesario}}
- **Refactor:** {{si aplica, o "ninguno"}}

### T2 — {{título corto}}

{{mismo formato}}

## Criterios de aceptación

- [ ] {{criterio observable y verificable, con el rol o datos concretos}}
- [ ] {{criterio}}
- [ ] `npm test` pasa sin tests rotos.
- [ ] {{verificación de frontal o de API, según aplique}}

## Decisiones tomadas por el modelo

Decisiones que el modelo ha tomado sin preguntar, para que el usuario pueda corregirlas.

- **{{decisión}}:** {{qué se ha elegido y por qué}}. Alternativa descartada: {{alternativa}}.

## Dudas abiertas

Preguntas que necesitan respuesta del usuario antes o durante la implementación.

- [ ] {{pregunta concreta, con las opciones si las hay}}
