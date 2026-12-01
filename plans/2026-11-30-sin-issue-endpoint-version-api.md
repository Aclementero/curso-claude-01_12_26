# Plan: Endpoint GET /api/v1/version en la API

## Título y metadatos

- **Issue:** sin-issue
- **Tipo:** feature
- **Proyectos afectados:** api
- **Fecha:** 2026-11-30
- **Estado:** borrador
- **Estimación total:** 3 tareas, ~25 min

## Objetivo

Exponer el nombre y la versión de la API en `GET /api/v1/version`, para que cualquier cliente o persona del equipo compruebe qué versión está desplegada. Es un endpoint público, sin autenticación.

## Alcance

**Incluye**

- Ruta `GET /api/v1/version` que responde `{ "name": string, "version": string }`.
- Lectura de `name` y `version` desde `packages/api/package.json`.
- Montaje de la ruta en `packages/api/src/app.ts`.
- Tests de la ruta con supertest.

**No incluye**

- Autenticación ni control de roles (el endpoint es público).
- Información de entorno, fecha de build o hash de commit.
- Cambios en el frontal ni en `web-shared`.

## Contexto

- **Situación actual:** no existe ningún endpoint de versión. El único endpoint informativo es `GET /health` en `packages/api/src/app.ts:35-37`, que devuelve `{ status: 'ok' }`.
- **Causa del bug o necesidad:** motivación. Hoy no hay forma de saber qué versión de la API está corriendo sin mirar el código o el `package.json`.
- **Piezas existentes que se reutilizan:** `app` exportado en `packages/api/src/app.ts:14` y `supertest` (ya en devDependencies). Las rutas simples del proyecto usan `Router` de Express, como `packages/api/src/routes/ingredient.routes.ts:1`.
- **Restricciones:**
  - La API usa estilo por capas para todo lo que no es `contexts/employee`, así que el router va en `packages/api/src/routes/`.
  - Las rutas relativas de la API necesitan extensión `.js` (ESM, `module: nodenext`).
  - `packages/api/package.json` tiene `"type": "module"`, por lo que no hay `__dirname`; la ruta al fichero se resuelve con `import.meta.url`.
- **Cómo se verifica:** tests de Vitest en `packages/api` con `npx vitest run src/routes/version.routes.test.ts`, y `npm test` para la suite completa.

## Tareas

Cada tarea se hace en TDD: primero el test que falla, luego el código mínimo que lo hace pasar, y después la limpieza. Duración máxima de 10 minutos por tarea.

### T1 — Test de la ruta de versión (rojo)

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** `packages/api/src/routes/version.routes.test.ts`
- **Test primero (rojo):**
  - Caso: `GET /api/v1/version` responde 200 con JSON cuyo `name` y `version` coinciden con los de `packages/api/package.json`.
  - Caso: la respuesta no requiere cabecera `Authorization`.
  - Ejemplo de código del test:

    ```ts
    import { describe, it, expect } from 'vitest'
    import request from 'supertest'
    import { readFileSync } from 'node:fs'
    import app from '../app.js'

    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf-8'))

    describe('GET /api/v1/version', () => {
      it('devuelve name y version del package.json', async () => {
        const res = await request(app).get('/api/v1/version')
        expect(res.status).toBe(200)
        expect(res.body).toEqual({ name: pkg.name, version: pkg.version })
      })
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/routes/version.routes.test.ts`. Debe fallar con 404 porque la ruta no existe.
- **Código (verde):** ninguno en esta tarea.
- **Refactor:** ninguno.

### T2 — Router de versión y montaje en app (verde)

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** `packages/api/src/routes/version.routes.ts` (nuevo), `packages/api/src/app.ts`
- **Test primero (rojo):** el de T1 sigue en rojo; no hay test nuevo.
- **Código (verde):**
  - Crear `packages/api/src/routes/version.routes.ts`: un `Router` con `router.get('/', ...)` que lee `../../package.json` relativo a `import.meta.url` (con `readFileSync` y `JSON.parse`), y responde `res.status(200).json({ name, version })`.
  - En `packages/api/src/app.ts`, importar el router con `import versionRoutes from '@routes/version.routes.js'` y montarlo con `app.use('/api/v1/version', versionRoutes)` antes de `app.use(errorHandler)`.
- **Ejecutar:** `cd packages/api && npx vitest run src/routes/version.routes.test.ts`. Debe pasar.
- **Refactor:** si la lectura del `package.json` se hace en el módulo a nivel de carga, dejarla en una constante, no dentro del handler.

### T3 — Verificación de la suite y del servidor real

- **Duración estimada:** 7 min
- **Proyecto y ficheros:** ninguno nuevo.
- **Test primero (rojo):** no aplica; es una tarea de verificación.
- **Código (verde):** ninguno.
- **Pasos:**
  1. Desde la raíz, `npm test`. Todos los tests deben pasar, incluidos los 88 existentes.
  2. Desde la raíz, `npm run dev:api` y, en otra terminal, `curl -s localhost:3000/api/v1/version`. Debe devolver `{"name":"@resttek/api","version":"1.0.0"}`.
- **Refactor:** ninguno.

## Criterios de aceptación

- [ ] `GET /api/v1/version` responde 200 con `{ "name": "@resttek/api", "version": "1.0.0" }` en la API arrancada.
- [ ] El endpoint no requiere autenticación.
- [ ] `version.routes.test.ts` pasa.
- [ ] `npm test` pasa sin tests rotos (88 previos más los nuevos).
- [ ] El router está montado en `app.ts` bajo `/api/v1/version`.

## Decisiones tomadas por el modelo

- **Ruta del router:** `packages/api/src/routes/version.routes.ts`, siguiendo el estilo por capas. Alternativa descartada: añadirla directamente en `app.ts` como `/health`.
- **Origen de los datos:** lectura de `package.json` en tiempo de carga con `readFileSync`. Alternativa descartada: `import pkg from '../../package.json' with { type: 'json' }`, que depende de la configuración de `resolveJsonModule` y de la versión de TypeScript.
- **Forma de la respuesta:** solo `name` y `version`, sin campos extra. Alternativa descartada: añadir `environment` o `uptime`, fuera del alcance pedido.
- **Ruta bajo `/api/v1`:** para seguir la convención del resto de endpoints. Alternativa descartada: `/version` sin prefijo, como `/health`.

## Dudas abiertas

- [ ] ¿El endpoint debe seguir público también en producción, o prefieres restringirlo a un rol (por ejemplo `manager` o `admin`) con `authenticate` y `authorize`?
- [ ] ¿Quieres que el nombre sea `@resttek/api` (el del `package.json`) o un nombre corto como `api`?
