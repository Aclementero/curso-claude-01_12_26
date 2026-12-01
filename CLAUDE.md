# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Monorepo layout

npm workspaces monorepo (`packages/*`). Domain vocabulary and docs are in Spanish (`docs/dominio/glosario.md`, `docs/arquitectura/*.md`); code identifiers are mostly English.

- `packages/api` — Express 5 + TypeScript API, SQLite via `sqlite3`. Port 3000.
- `packages/web-admin` — Angular 21 admin panel. Port 4200.
- `packages/web-empleados` — Angular 21 app for staff (cocina, barra, salón). Port 4201.
- `packages/web-clientes` — Angular 21 customer ordering app. Port 4202.
- `packages/web-shared` — Angular library consumed as **source** (`main: src/index.ts`, plus a `paths` mapping in each frontend's `tsconfig.json`). Holds auth (store, service, guard, interceptors), `API_URL` token, login/register components, and the shared styles.

## Commands

Run from the repo root unless noted.

```bash
npm install                 # installs all workspaces
npm run seed                # WIPES all tables, then seeds test data; prints test credentials
npm run dev:api             # API with tsx watch on :3000
npm run dev:admin           # also: dev:empleados, dev:clientes
npm test                    # runs API Vitest suite once
npm run build -w @resttek/web-admin   # likewise web-empleados / web-clientes
```

Single test file or test name (inside `packages/api`):

```bash
cd packages/api
npx vitest run src/services/order.service.test.ts
npx vitest run -t "nombre del test"
npm run test:watch          # watch mode
```

Notes:
- There is no lint script and no frontend test script. `web-clientes` has Prettier (`.prettierrc`) but no npm script for it.
- The API has no build script; it runs through `tsx` in dev.
- Frontends talk to the API through the dev proxy (`proxy.conf.json`: `/api` → `http://localhost:3000`). `environment.ts` uses `apiUrl: '/api/v1'`, so always open the frontend's port, not the API's.
- After changing `web-shared`, restart the frontend dev server that consumes it; Angular does not pick up changes in it reliably (see `docs/arquitectura/arquitectura-frontend.md`).
- SQLite file is `packages/api/resttek.db`, created and migrated at startup. Tests use `:memory:` when `NODE_ENV=test`. The DB is only initialized in `src/server.ts`, so tests that need it must initialize it explicitly.

## API architecture: two styles coexist

This is the most important thing to know before touching `packages/api/src`.

1. **`contexts/employee/`** (employees, auth, roles) uses hexagonal + DDD: `domain/` (the only real domain entity, `Employee`, built via a private constructor and `create()`; value objects `Email`, `Role`), `application/` (use cases with a single `execute()`, constructor injection), `infrastructure/` (SQLite repo, bcrypt auth service, controllers, routes). Its wiring lives in `contexts/employee/infrastructure/http/dependencies.ts`.
2. **Everything else** (`restaurant`, `dish`, `ingredient`, `order`) is layered by file type across the top-level folders: `models/` → `repositories/` (interface and SQLite impl in one file) → `services/` → `controllers/` → `routes/`. Models are plain interfaces; validation lives in services and `normalizeX()` functions in `models/`. Route files construct their own repo/service/controller chain (see `routes/order.routes.ts`).

Mounting happens in `src/app.ts`, which also sets up CORS, JSON parsing, `/health`, and the `errorHandler`. `src/server.ts` initializes the DB, then listens.

Path aliases (`@employee/*`, `@shared/*`, `@routes/*`, `@services/*`, `@repositories/*`, `@controllers/*`, `@models/*`, `@config/*`, `@errors/*`, `@scripts/*`) are defined in `packages/api/tsconfig.json`. Relative imports inside the API need the `.js` extension (ESM, `module: nodenext`). The same aliases are resolved by `tsx` at runtime and by `vite-tsconfig-paths` in tests.

### Errors and auth

- Domain errors extend `AppError` (`src/errors/`). `contexts/shared/infrastructure/http/errorHandler.ts` maps them to HTTP status **by class name** (`NOT_FOUND_ERRORS`, `UNAUTHORIZED_ERRORS` lists). Adding a new "not found" error means adding its name to that list, or it becomes a 400.
- `OrderController` is the exception: it catches errors itself and does not call `next(error)`, so its status codes differ from the rest. Check this file before assuming the global handler applies.
- Auth is JWT via `contexts/shared/infrastructure/http/middlewares.ts`: `authenticate` sets `req.user`, `authorize(roles)` checks `req.user.role`. Role names: `admin`, `manager`, `camarero`, `cocinero`, `cliente`. The manager role is `manager`, not `gerente`.
- Authorization is applied route by route, not globally. Restaurant-scoped routers (dishes, ingredients, restaurant-employees) also run `restrictToOwnRestaurant(...)`, so non-admin users can only touch their own restaurant; order access rules live in `services/access-control.ts`. Per-role rules for changing an order item's status live in `services/order-item-permissions.ts` (cocinero: non-drink dishes pendiente→preparando→listo; camarero: drinks pendiente→listo and listo→entregado, any item listo→entregado; manager: anything). When adding routes, decide the role list explicitly.
- The JWT secret is read in two places (`contexts/employee/infrastructure/BcryptAuthService.ts` signs tokens, `middlewares.ts` verifies them), each falling back to the same hard-coded default when `JWT_SECRET` is unset. Keep them in sync if you change either. Tokens expire after 8h.

### Tests

Vitest with `globals: true` (`packages/api/vitest.config.ts`). Tests sit next to the code they cover. Mocks are in `repositories/mocks/` and `contexts/employee/application/mocks/`. There are **no HTTP integration tests**: `supertest` is installed but unused, so routes, middlewares, and the error handler are not covered by the suite.

## Frontend architecture

All three apps share the same Angular 21 setup: standalone components, zoneless change detection (`provideZonelessChangeDetection()`), signals, and lazy-loaded routes. Each `app.config.ts` provides `API_URL`, `authInterceptor` and `errorInterceptor` from `@resttek/web-shared`, and the Lucide icons they use.

- **Auth flow**: `AuthStore` (signals, persisted to `localStorage` under `auth_token` / `auth_user`) → `AuthService` calls `/api/v1/auth/*` → `authInterceptor` attaches the Bearer token → `authGuard` protects routes. Login and register components live in web-shared and are reused by the apps.
- **State**: `web-admin` and `web-empleados` use a store-per-feature pattern (`providedIn: 'root'`, private writable signals exposed as `asReadonly()`, service observables converted with `firstValueFrom`). `web-clientes` mostly skips stores: components call services with `.subscribe()` directly. Its only store, `CartStore`, is local-only.
- **Polling, not websockets**: `OrderStore` in web-empleados polls every 30 s; `web-clientes` polls in components (`my-orders` every 10 s, `order-detail` every 5 s) with `setInterval`.
- **Role-based navigation**: `web-empleados`' `ShellComponent` computes visible menu entries from the role. Authorization itself is enforced only by the API.
- `web-clientes` has no wildcard route, and `LoginComponent`/`RegisterComponent` are eagerly loaded there. Don't assume lazy loading everywhere.

## Domain notes

- Order items move through `pendiente → preparando → listo → entregado` (`normalizeOrderStatus()` in `models/order.model.ts`). Kitchen and bar staff advance them via the empleados app.
- Dish categories: `entrante`, `principal`, `postre`, `bebida`. Ingredient units: `kg`, `g`, `l`, `ml`, `unidad`.
- Test logins are listed in the root `README.md`. Each password equals its email.
