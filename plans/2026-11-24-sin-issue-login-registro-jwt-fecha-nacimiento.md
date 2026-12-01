# Plan: Login y registro de usuarios con JWT de 1 hora y fecha de nacimiento

## Título y metadatos

- **Issue:** sin-issue
- **Tipo:** feature
- **Proyectos afectados:** api, web-shared, web-clientes
- **Fecha:** 2026-11-24
- **Estado:** borrador
- **Estimación total:** 15 tareas, ~2 h

## Objetivo

Que los usuarios se registren con nombre, email, contraseña y fecha de nacimiento, e inicien sesión con un JWT firmado con `jsonwebtoken` que caduca a la hora, de modo que una sesión robada o abandonada deje de ser válida mucho antes que hoy (8 h).

## Alcance

**Incluye**

- Cambiar la caducidad de todos los tokens de 8 h a 1 h.
- Añadir la fecha de nacimiento al usuario: dominio, base de datos, repositorio, casos de uso, API y formulario de registro.
- Validar en el backend la fecha de nacimiento (formato, fecha real, no futura) y la longitud mínima de la contraseña.
- Devolver la fecha de nacimiento en las respuestas de login y registro.
- Migración idempotente para añadir la columna a bases de datos ya existentes.
- Que el frontal detecte un token caducado antes de entrar en rutas protegidas.
- Tests HTTP de los endpoints de login y registro.
- Actualizar la documentación que menciona las 8 h.

**No incluye**

- Refresh tokens ni renovación automática de la sesión (ver dudas).
- Cambios en el alta de empleados desde `web-admin` (`CreateEmployeeUseCase`).
- Edad mínima para registrarse (ver dudas).
- Unificar la lectura de `JWT_SECRET`, hoy duplicada en dos ficheros.
- Recuperación de contraseña o verificación de email.

## Contexto

- **Situación actual:** el login y el registro ya existen en el contexto hexagonal `employee` de la API.
  - Rutas: `POST /api/v1/auth/login` y `POST /api/v1/auth/register` (`packages/api/src/contexts/employee/infrastructure/http/auth.routes.ts:6-7`), montadas en `packages/api/src/app.ts`.
  - El token se firma con `jsonwebtoken` y caduca a las 8 h: `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts:18`. Se verifica en `packages/api/src/contexts/shared/infrastructure/http/middlewares.ts`.
  - El registro crea un `Employee` con rol `cliente`: `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts:32-48`. No valida la contraseña en el backend; solo el frontal exige 6 caracteres (`packages/web-shared/src/lib/components/register/register.component.ts:34`).
  - La entidad `Employee` tiene `firstName`, `lastName`, `email`, `passwordHash`, `role` y `restaurantId`, sin fecha de nacimiento: `packages/api/src/contexts/employee/domain/Employee.ts:6-14`.
  - La tabla `employees` no tiene columna de fecha de nacimiento: `packages/api/src/config/database.ts:104-113`.
  - El repositorio lee y escribe columnas explícitas en cada consulta: `packages/api/src/contexts/employee/infrastructure/SqliteEmployeeRepository.ts:10,19,27,46,51,59`.
  - En el frontal, `AuthService.register()` envía nombre, apellidos, email y contraseña (`packages/web-shared/src/lib/auth/auth.service.ts:35-45`). El formulario está en `packages/web-shared/src/lib/components/register/` y solo lo usa `web-clientes` (`packages/web-clientes/src/app/app.routes.ts:6`).
  - `AuthStore.isAuthenticated` solo comprueba que haya token, no si ha caducado (`packages/web-shared/src/lib/auth/auth.store.ts:14`). El `errorInterceptor` ya limpia la sesión y redirige a `/login` ante un 401 (`packages/web-shared/src/lib/http/error.interceptor.ts:15-28`).
- **Necesidad:** con caducidad de 1 h el usuario verá muchas más sesiones expiradas, así que el frontal debe gestionarlas bien. La fecha de nacimiento es un dato nuevo del usuario que hoy no existe en ninguna capa.
- **Piezas existentes que se reutilizan:** `LoginUseCase`, `RegisterClientUseCase`, `BcryptAuthService`, `SqliteEmployeeRepository`, el patrón de value objects (`Email`, `Role`), `AppError` y el `errorHandler` (cualquier `AppError` nuevo se traduce a 400 sin tocar el handler), `errorInterceptor` del frontal.
- **Restricciones:**
  - La API sigue en el estilo hexagonal del contexto `employee`: value object en `domain/value-objects/`, validación en `Employee.create()` y en los casos de uso.
  - `Employee` se usa también para empleados creados por el admin y en el seed; la fecha de nacimiento no puede romperlos.
  - No hay framework de migraciones: `runInitialMigrations()` solo ejecuta `CREATE TABLE IF NOT EXISTS`, que no añade columnas a una base ya creada.
  - El contenido del JWT (`id`, `role`, `restaurantId`) no cambia, porque lo usan los permisos de la API.
- **Cómo se verifica:** tests de Vitest en `packages/api` (`npx vitest run <ruta>` o `npm test`), incluidos tests HTTP con `supertest` contra SQLite en memoria. En el frontal no hay runner de tests: se verifica con `npm run build -w @resttek/web-clientes` y en el navegador.

## Tareas

Cada tarea se hace en TDD: primero el test que falla, luego el código mínimo que lo hace pasar, y después la limpieza. Duración máxima de 10 minutos por tarea.

### T1 — El token caduca en 1 hora

- **Duración estimada:** 5 min
- **Proyecto y ficheros:** api (contexto `employee`, infraestructura). `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.ts`, nuevo `packages/api/src/contexts/employee/infrastructure/BcryptAuthService.test.ts`
- **Test primero (rojo):**
  - Caso: un token generado tiene `exp - iat` igual a 3600 segundos.
  - Ejemplo de código del test:

    ```ts
    import { describe, it, expect } from 'vitest'
    import jwt from 'jsonwebtoken'
    import { BcryptAuthService } from '@employee/infrastructure/BcryptAuthService.js'

    describe('BcryptAuthService.generateToken', () => {
        it('genera tokens que caducan en 1 hora', () => {
            const token = new BcryptAuthService().generateToken({ id: 'u1', role: 'cliente', restaurantId: null })
            const { iat, exp } = jwt.decode(token) as { iat: number; exp: number }
            expect(exp - iat).toBe(3600)
        })
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/infrastructure/BcryptAuthService.test.ts` (falla con 28800).
- **Código (verde):** sustituir `expiresIn: '8h'` por una constante exportada `export const TOKEN_EXPIRES_IN = '1h'` y usarla en `jwt.sign`.
- **Refactor:** ninguno.

### T2 — Value object `BirthDate`

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** api (contexto `employee`, dominio). Nuevo `packages/api/src/contexts/employee/domain/value-objects/BirthDate.ts`, nuevo `BirthDate.test.ts` en la misma carpeta, `packages/api/src/errors/DomainErrors.ts`
- **Test primero (rojo):**
  - Casos: acepta `YYYY-MM-DD` válido; rechaza otro formato, fechas inexistentes y fechas futuras con `InvalidBirthDateError`.
  - Ejemplo de código del test:

    ```ts
    import { describe, it, expect } from 'vitest'
    import { BirthDate } from '@employee/domain/value-objects/BirthDate.js'
    import { InvalidBirthDateError } from '@errors/DomainErrors.js'

    describe('BirthDate', () => {
        it('acepta una fecha ISO válida', () => {
            expect(new BirthDate('1990-05-17').getValue()).toBe('1990-05-17')
        })
        it('rechaza formatos que no son YYYY-MM-DD', () => {
            expect(() => new BirthDate('17/05/1990')).toThrow(InvalidBirthDateError)
        })
        it('rechaza fechas que no existen', () => {
            expect(() => new BirthDate('2023-02-30')).toThrow(InvalidBirthDateError)
        })
        it('rechaza fechas futuras', () => {
            expect(() => new BirthDate('2999-01-01')).toThrow(InvalidBirthDateError)
        })
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/domain/value-objects/BirthDate.test.ts`
- **Código (verde):** clase `BirthDate` con constructor que valida con la regex `^\d{4}-\d{2}-\d{2}$`, comprueba que `new Date(value + 'T00:00:00Z')` reproduce el mismo año, mes y día (descarta `2023-02-30`) y que no es posterior a hoy; método `getValue()`. Añadir `InvalidBirthDateError extends AppError` en `DomainErrors.ts`.
- **Refactor:** ninguno.

### T3 — `Employee` admite fecha de nacimiento opcional

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** api (contexto `employee`, dominio). `packages/api/src/contexts/employee/domain/Employee.ts`, `packages/api/src/contexts/employee/domain/Employee.test.ts`
- **Test primero (rojo):**
  - Casos: crea un empleado con `birthDate: '1990-05-17'` y el getter la devuelve; sin `birthDate` el getter devuelve `null`; con una fecha inválida lanza `InvalidBirthDateError`.
  - Ejemplo de código del test:

    ```ts
    it('guarda la fecha de nacimiento cuando se informa', () => {
        const employee = Employee.create({
            id: 'c1', firstName: 'Laura', lastName: 'Gómez', email: 'laura@resttek.com',
            passwordHash: 'hash', role: 'cliente', restaurantId: null, birthDate: '1990-05-17'
        })
        expect(employee.birthDate).toBe('1990-05-17')
    })

    it('deja la fecha de nacimiento a null si no se informa', () => {
        const employee = Employee.create({
            id: 'e1', firstName: 'Juan', lastName: 'García', email: 'juan@resttek.com',
            passwordHash: 'hash', role: 'cocinero', restaurantId: 'rest-1'
        })
        expect(employee.birthDate).toBeNull()
    })

    it('rechaza una fecha de nacimiento inválida', () => {
        expect(() => Employee.create({
            id: 'c2', firstName: 'Ana', lastName: 'Ruiz', email: 'ana@resttek.com',
            passwordHash: 'hash', role: 'cliente', restaurantId: null, birthDate: '2999-01-01'
        })).toThrow(InvalidBirthDateError)
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/domain/Employee.test.ts`
- **Código (verde):** añadir `birthDate?: string | null` a `EmployeeProps`, campo privado `_birthDate: BirthDate | null`, construirlo en `create()` solo si viene informado, y getter `birthDate: string | null`.
- **Refactor:** ninguno.

### T4 — Migración idempotente de la columna `birth_date`

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** api (capas, `config`). `packages/api/src/config/database.ts`, nuevo `packages/api/src/config/database.test.ts`
- **Test primero (rojo):**
  - Casos: tras `initialize()` la tabla `employees` tiene la columna `birth_date`; llamar dos veces a `addColumnIfMissing` no falla ni duplica la columna; funciona sobre una tabla antigua creada sin la columna.
  - Ejemplo de código del test:

    ```ts
    import { describe, it, expect, beforeEach, afterEach } from 'vitest'
    import { Database } from '@config/database.js'

    describe('Database migrations', () => {
        let db: Database

        beforeEach(async () => {
            process.env.NODE_ENV = 'test'
            db = new Database()
            await db.initialize()
        })
        afterEach(async () => { await db.close() })

        const columns = async (table: string) =>
            (await db.all<{ name: string }>(`PRAGMA table_info(${table})`)).map(c => c.name)

        it('añade birth_date a employees al inicializar', async () => {
            expect(await columns('employees')).toContain('birth_date')
        })

        it('addColumnIfMissing es idempotente sobre una tabla antigua', async () => {
            await db.run('CREATE TABLE legacy (id TEXT PRIMARY KEY)')
            await db.addColumnIfMissing('legacy', 'birth_date', 'TEXT')
            await db.addColumnIfMissing('legacy', 'birth_date', 'TEXT')
            expect((await columns('legacy')).filter(c => c === 'birth_date')).toHaveLength(1)
        })
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/config/database.test.ts`
- **Código (verde):** método público `addColumnIfMissing(table, column, definition)` que consulta `PRAGMA table_info` y ejecuta `ALTER TABLE ... ADD COLUMN` solo si falta. Llamarlo al final de `runInitialMigrations()` con `('employees', 'birth_date', 'TEXT')`.
- **Refactor:** ninguno.

### T5 — El repositorio guarda y lee la fecha de nacimiento

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** api (contexto `employee`, infraestructura). `packages/api/src/contexts/employee/infrastructure/SqliteEmployeeRepository.ts`, `packages/api/src/contexts/employee/infrastructure/SqliteEmployeeRepository.test.ts`
- **Test primero (rojo):**
  - Casos: un cliente guardado con `birthDate` se recupera con ella por email; un empleado sin ella se recupera con `null`.
  - Ejemplo de código del test (dentro del `describe` existente, que ya inicializa la base en memoria):

    ```ts
    it('persiste la fecha de nacimiento', async () => {
        const client = Employee.create({
            id: 'cl-1', firstName: 'Laura', lastName: 'Gómez', email: 'laura@test.com',
            passwordHash: 'hash', role: 'cliente', restaurantId: null, birthDate: '1990-05-17'
        })
        await repository.save(client)
        const found = await repository.findByEmail('laura@test.com')
        expect(found?.birthDate).toBe('1990-05-17')
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/infrastructure/SqliteEmployeeRepository.test.ts`
- **Código (verde):** añadir `birth_date as birthDate` a los cuatro `SELECT`, la columna a `INSERT` y `UPDATE`, y `birthDate: row.birthDate ?? null` en `mapToDomain`.
- **Refactor:** extraer la lista de columnas del `SELECT`, que se repite cuatro veces, a una constante `SELECT_COLUMNS`.

### T6 — El registro exige fecha de nacimiento y la devuelve

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** api (contexto `employee`, aplicación). `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts`, `packages/api/src/contexts/employee/application/RegisterClientUseCase.test.ts`, `packages/api/src/errors/DomainErrors.ts`
- **Test primero (rojo):**
  - Casos: con `birthDate` válida, la respuesta incluye `employee.birthDate`; sin `birthDate` lanza `BirthDateRequiredError` y no guarda nada. Actualizar los dos tests existentes para que envíen `birthDate`.
  - Ejemplo de código del test:

    ```ts
    it('devuelve la fecha de nacimiento del cliente registrado', async () => {
        vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue(null)
        const result = await useCase.execute({
            firstName: 'John', lastName: 'Doe', email: 'john@example.com',
            password: 'password123', birthDate: '1990-05-17'
        })
        expect(result.employee.birthDate).toBe('1990-05-17')
    })

    it('exige la fecha de nacimiento', async () => {
        vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue(null)
        await expect(useCase.execute({
            firstName: 'John', lastName: 'Doe', email: 'john@example.com', password: 'password123'
        } as any)).rejects.toThrow(BirthDateRequiredError)
        expect(mockEmployeeRepo.save).not.toHaveBeenCalled()
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/application/RegisterClientUseCase.test.ts`
- **Código (verde):** añadir `birthDate: string` a `RegisterClientDTO` y `birthDate: string | null` a la respuesta; lanzar `BirthDateRequiredError` (nuevo, en `DomainErrors.ts`) si falta, antes de buscar el email; pasar `birthDate` a `Employee.create()`.
- **Refactor:** ninguno.

### T7 — El registro exige contraseña de al menos 6 caracteres

- **Duración estimada:** 5 min
- **Proyecto y ficheros:** api (contexto `employee`, aplicación). `packages/api/src/contexts/employee/application/RegisterClientUseCase.ts`, `RegisterClientUseCase.test.ts`, `packages/api/src/errors/DomainErrors.ts`
- **Test primero (rojo):**
  - Caso: con contraseña `'abc'` lanza `PasswordTooShortError` y no guarda.
  - Ejemplo de código del test:

    ```ts
    it('rechaza contraseñas de menos de 6 caracteres', async () => {
        vi.mocked(mockEmployeeRepo.findByEmail!).mockResolvedValue(null)
        await expect(useCase.execute({
            firstName: 'John', lastName: 'Doe', email: 'john@example.com',
            password: 'abc', birthDate: '1990-05-17'
        })).rejects.toThrow(PasswordTooShortError)
        expect(mockEmployeeRepo.save).not.toHaveBeenCalled()
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/application/RegisterClientUseCase.test.ts`
- **Código (verde):** constante `MIN_PASSWORD_LENGTH = 6` y comprobación al inicio de `execute()`; nuevo `PasswordTooShortError` en `DomainErrors.ts`.
- **Refactor:** ninguno.

### T8 — El login devuelve la fecha de nacimiento

- **Duración estimada:** 5 min
- **Proyecto y ficheros:** api (contexto `employee`, aplicación). `packages/api/src/contexts/employee/application/LoginUseCase.ts`, `packages/api/src/contexts/employee/application/EmployeeUseCases.test.ts`
- **Test primero (rojo):**
  - Caso: al iniciar sesión con un cliente que tiene fecha de nacimiento, la respuesta la incluye.
  - Ejemplo de código del test (usa `MockEmployeeRepository` y `MockAuthService` de `application/mocks/MockDependencies.ts`):

    ```ts
    it('incluye la fecha de nacimiento en la respuesta del login', async () => {
        const repo = new MockEmployeeRepository()
        const auth = new MockAuthService()
        await repo.save(Employee.create({
            id: 'cl-1', firstName: 'Laura', lastName: 'Gómez', email: 'laura@test.com',
            passwordHash: await auth.hashPassword('secreto1'), role: 'cliente',
            restaurantId: null, birthDate: '1990-05-17'
        }))
        const result = await new LoginUseCase(repo, auth).execute({ email: 'laura@test.com', passwordRaw: 'secreto1' })
        expect(result.employee.birthDate).toBe('1990-05-17')
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/application/EmployeeUseCases.test.ts`
- **Código (verde):** añadir `birthDate: string | null` a `LoginResponse.employee` y devolver `employee.birthDate`.
- **Refactor:** `LoginResponse` y `RegisterClientResponse` comparten la misma forma de `employee`; extraer un tipo `AuthUserDTO` y una función `toAuthUser(employee)` en `application/`.

### T9 — Endpoint de registro con fecha de nacimiento (test HTTP)

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** api (contexto `employee`, infraestructura HTTP). `packages/api/src/contexts/employee/infrastructure/http/AuthController.ts`, nuevo `packages/api/src/contexts/employee/infrastructure/http/auth.http.test.ts`
- **Test primero (rojo):**
  - Casos: `POST /api/v1/auth/register` con `birthDate` responde 201 e incluye `employee.birthDate`; sin `birthDate` responde 400 con `error: 'BirthDateRequiredError'`.
  - Ejemplo de código del test:

    ```ts
    import { describe, it, expect, beforeAll, afterAll } from 'vitest'
    import request from 'supertest'
    import app from '../../../../app.js'
    import { dbConfig } from '@config/database.js'

    describe('Auth HTTP', () => {
        beforeAll(async () => { await dbConfig.initialize() })
        afterAll(async () => { await dbConfig.close() })

        it('registra un cliente con fecha de nacimiento', async () => {
            const res = await request(app).post('/api/v1/auth/register').send({
                firstName: 'Ana', lastName: 'Ruiz', email: 'ana@test.com',
                password: 'secreto1', birthDate: '1995-03-10'
            })
            expect(res.status).toBe(201)
            expect(res.body.employee.birthDate).toBe('1995-03-10')
        })

        it('responde 400 si falta la fecha de nacimiento', async () => {
            const res = await request(app).post('/api/v1/auth/register').send({
                firstName: 'Ana', lastName: 'Ruiz', email: 'otra@test.com', password: 'secreto1'
            })
            expect(res.status).toBe(400)
            expect(res.body.error).toBe('BirthDateRequiredError')
        })
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/infrastructure/http/auth.http.test.ts`
  - Comprobación de seguridad del test: `dbConfig` decide la ruta de la base al importarse. Vitest define `NODE_ENV=test`, así que debe usar `:memory:`. En la primera ejecución, comprobar que la fecha de modificación de `packages/api/resttek.db` no cambia.
- **Código (verde):** en `AuthController.register`, pasar `birthDate: req.body.birthDate` al caso de uso. No hace falta tocar el `errorHandler`: los `AppError` nuevos se traducen a 400.
- **Refactor:** ninguno.

### T10 — Login por HTTP con token de 1 hora

- **Duración estimada:** 8 min
- **Proyecto y ficheros:** api (contexto `employee`, infraestructura HTTP). `packages/api/src/contexts/employee/infrastructure/http/auth.http.test.ts`
- **Test primero (rojo):**
  - Casos: el usuario registrado en T9 inicia sesión, recibe 200 y un token con `exp - iat = 3600`; con contraseña incorrecta recibe 401.
  - Ejemplo de código del test:

    ```ts
    it('el login devuelve un token que caduca en 1 hora', async () => {
        const res = await request(app).post('/api/v1/auth/login').send({ email: 'ana@test.com', password: 'secreto1' })
        expect(res.status).toBe(200)
        const { iat, exp } = jwt.decode(res.body.token) as { iat: number; exp: number }
        expect(exp - iat).toBe(3600)
        expect(res.body.employee.birthDate).toBe('1995-03-10')
    })

    it('responde 401 con una contraseña incorrecta', async () => {
        const res = await request(app).post('/api/v1/auth/login').send({ email: 'ana@test.com', password: 'mala' })
        expect(res.status).toBe(401)
    })
    ```

  - Comando: `cd packages/api && npx vitest run src/contexts/employee/infrastructure/http/auth.http.test.ts`
- **Código (verde):** ninguno esperado: T1, T8 y T9 ya lo cubren. Si el test falla, el fallo indica una pieza que no está conectada.
- **Refactor:** ninguno.

### T11 — Formulario de registro con fecha de nacimiento

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-shared (consumido por web-clientes). `packages/web-shared/src/lib/auth/auth.service.ts`, `packages/web-shared/src/lib/components/register/register.component.ts`, `register.component.html`
- **Test primero (rojo):**
  - Caso: no hay runner de tests en frontal. El "rojo" es la compilación: al cambiar la firma de `AuthService.register()` para recibir `birthDate`, el build falla porque `RegisterComponent` no la envía.
  - Ejemplo de código (cambio que provoca el rojo):

    ```ts
    async register(firstName: string, lastName: string, email: string, password: string, birthDate: string): Promise<void>
    ```

  - Comando: `npm run build -w @resttek/web-clientes` (falla por la llamada sin `birthDate`).
- **Código (verde):**
  - Añadir `birthDate: string | null` a `LoginResponse.employee` y enviar `birthDate` en el cuerpo de `/auth/register`.
  - En `RegisterComponent`, campo `birthDate = ''`, validación de que está informado antes de enviar, y pasarlo a `register()`.
  - En la plantilla, un `<input type="date" id="birthDate" name="birthDate" required [max]="today">` con su `<label for="birthDate">Fecha de nacimiento</label>`, siguiendo el marcado de los campos existentes.
  - Mostrar el mensaje del backend si responde `BirthDateRequiredError`, `InvalidBirthDateError` o `PasswordTooShortError`, en lugar del error genérico.
- **Refactor:** ninguno.
- **Verificación:** `npm run build -w @resttek/web-clientes` compila. En `http://localhost:4202/register`, registrar un usuario con fecha y comprobar que entra; intentar sin fecha y comprobar el mensaje de error.

### T12 — El frontal detecta tokens caducados

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** web-shared. Nuevo `packages/web-shared/src/lib/auth/token.utils.ts`, `packages/web-shared/src/lib/auth/auth.store.ts`
- **Test primero (rojo):**
  - Caso: no hay runner de tests en frontal. Prueba manual que hoy falla: con un token caducado en `localStorage`, abrir una ruta protegida debería llevar a `/login`, pero hoy `authGuard` deja pasar porque solo comprueba que el token exista.
  - Ejemplo de código de la función a crear:

    ```ts
    export function isTokenExpired(token: string, nowMs: number = Date.now()): boolean {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')))
            return typeof payload.exp !== 'number' || payload.exp * 1000 <= nowMs
        } catch {
            return true
        }
    }
    ```

  - Comando: en la consola del navegador de `http://localhost:4202`, sustituir `auth_token` por un token con `exp` pasado y navegar a `/orders`.
- **Código (verde):** `isAuthenticated = computed(() => { const t = this._token(); return t !== null && !isTokenExpired(t) })`. Al iniciar el store, si el token guardado está caducado, llamar a `clearSession()`.
- **Refactor:** ninguno.
- **Verificación:** con el token caducado, la navegación termina en `/login` y `localStorage` queda sin `auth_token`; con un token válido, la navegación funciona como antes. `npm run build` de los tres frontales compila.

### T13 — El seed incluye fecha de nacimiento para los clientes

- **Duración estimada:** 5 min
- **Proyecto y ficheros:** api (script). `packages/api/src/scripts/seed.ts`
- **Test primero (rojo):**
  - Caso: el seed no tiene tests. Comprobación que hoy falla: tras `npm run seed`, el login de `cliente1@resttek.com` devuelve `employee.birthDate` igual a `null`.
  - Ejemplo de comprobación:

    ```bash
    npm run seed
    curl -s -X POST http://localhost:3000/api/v1/auth/login -H "Content-Type: application/json" \
      -d '{"email":"cliente1@resttek.com","password":"cliente1@resttek.com"}'
    ```

  - Comando: el anterior, con la API arrancada (`npm run dev:api`).
- **Código (verde):** añadir `birthDate` a los dos clientes del array `employees` del seed (por ejemplo `'1992-04-12'` y `'1988-11-30'`) y pasarlo a `Employee.create()`. Los empleados quedan sin fecha.
- **Refactor:** ninguno.

### T14 — Actualizar la documentación

- **Duración estimada:** 5 min
- **Proyecto y ficheros:** documentación. `CLAUDE.md`, `docs/dominio/glosario.md`, `docs/dominio/modelo-datos.md`, `RESUMEN-PROYECTO.md`
- **Test primero (rojo):**
  - Caso: ninguna mención a la caducidad antigua.
  - Ejemplo de comprobación:

    ```bash
    grep -rn -i "8 h\|8h\|8 horas" CLAUDE.md RESUMEN-PROYECTO.md docs/
    ```

  - Comando: el anterior; hoy devuelve 4 coincidencias.
- **Código (verde):** cambiar las menciones a 1 h; añadir `birth_date` (TEXT, nullable, `YYYY-MM-DD`) a la tabla `employees` en `modelo-datos.md`; añadir la fecha de nacimiento a la descripción del registro en `RESUMEN-PROYECTO.md`.
- **Refactor:** ninguno.

### T15 — Verificación de extremo a extremo

- **Duración estimada:** 10 min
- **Proyecto y ficheros:** todos los afectados.
- **Test primero (rojo):** no aplica; es la comprobación final.
- **Código (verde):** ninguno. Pasos:

  ```bash
  npm test                                   # todos los tests de la API en verde
  for p in web-admin web-empleados web-clientes; do npm run build -w @resttek/$p; done
  npm run dev:api                            # en otra terminal
  curl -s -X POST http://localhost:3000/api/v1/auth/register -H "Content-Type: application/json" \
    -d '{"firstName":"Prueba","lastName":"Final","email":"final@test.com","password":"secreto1","birthDate":"2000-01-01"}'
  ```

  - Decodificar el token devuelto (por ejemplo, con `node -e` y `jsonwebtoken`) y comprobar `exp - iat = 3600`.
  - En el navegador, `web-clientes` (`http://localhost:4202/register`): registro con fecha, login, y expulsión a `/login` con un token caducado.
  - Comprobar que los empleados del seed (`gerente1@resttek.com`, `cocinero1@resttek.com`) siguen iniciando sesión en `web-admin` y `web-empleados`.
- **Refactor:** ninguno.

## Criterios de aceptación

- [ ] `POST /api/v1/auth/register` con nombre, apellidos, email, contraseña y fecha de nacimiento válida responde 201 con un token y `employee.birthDate`.
- [ ] El registro responde 400 si falta la fecha de nacimiento, si no es una fecha real en formato `YYYY-MM-DD`, si es futura, o si la contraseña tiene menos de 6 caracteres.
- [ ] `POST /api/v1/auth/login` devuelve un token firmado con `jsonwebtoken` cuyo `exp - iat` es 3600 segundos, para clientes y para empleados.
- [ ] Una base de datos existente recibe la columna `birth_date` al arrancar la API, sin perder datos.
- [ ] Los empleados existentes y los creados desde `web-admin` siguen funcionando sin fecha de nacimiento.
- [ ] El formulario de registro de `web-clientes` pide la fecha de nacimiento y muestra los errores de validación del backend.
- [ ] Con un token caducado, el frontal redirige a `/login` sin necesidad de una petición fallida.
- [ ] `npm test` pasa sin tests rotos y los tres frontales compilan.
- [ ] La documentación ya no menciona tokens de 8 h.

## Decisiones tomadas por el modelo

Decisiones que el modelo ha tomado sin preguntar, para que el usuario pueda corregirlas.

- **Ampliar el login y el registro existentes en lugar de crear unos nuevos:** ya existen con `jsonwebtoken` en el contexto `employee`. Alternativa descartada: un módulo de usuarios separado, que duplicaría la autenticación y los permisos.
- **"Nombre" se mantiene como nombre y apellidos (`firstName` y `lastName`):** el formulario y la base de datos ya lo separan. Alternativa descartada: un único campo `name`, que obligaría a migrar los datos y cambiar todas las pantallas.
- **Fecha de nacimiento obligatoria solo en el registro de clientes y opcional en la entidad:** `Employee` también representa al personal creado por el admin y al seed. Alternativa descartada: obligatoria para todos, que rompería el alta de empleados.
- **Formato `YYYY-MM-DD` y validación en un value object `BirthDate`:** sigue el patrón de `Email` y `Role`, y es el formato que produce `<input type="date">`. Alternativa descartada: aceptar cualquier cadena que `Date` sepa interpretar.
- **Migración idempotente con `addColumnIfMissing` en lugar de modificar `CREATE TABLE`:** `CREATE TABLE IF NOT EXISTS` no añade columnas a bases existentes. Alternativa descartada: pedir que se borre `resttek.db`.
- **Caducidad de 1 h para todos los roles:** la petición no distingue entre clientes y personal. Alternativa descartada: 1 h solo para clientes.
- **Sin refresh token:** al caducar, el usuario vuelve a iniciar sesión; el `errorInterceptor` ya redirige ante un 401. Alternativa descartada: implementar renovación automática, fuera del alcance pedido.
- **El contenido del JWT no cambia:** sigue siendo `id`, `role` y `restaurantId`. La fecha de nacimiento viaja en la respuesta, no en el token.
- **Validación de contraseña mínima de 6 caracteres también en el backend:** hoy solo la aplica el frontal, y se salta con una llamada directa a la API.
- **Comprobar la caducidad en el `AuthStore` del frontal:** con tokens de 1 h, entrar en una ruta protegida con un token caducado sería frecuente.

## Dudas abiertas

Preguntas que necesitan respuesta del usuario antes o durante la implementación.

- [ ] ¿Hay una edad mínima para registrarse? Opciones: ninguna (solo se rechazan fechas futuras, como en el plan), 14 años o 18 años.
- [ ] ¿Qué hacer cuando caduca el token de un empleado durante el turno? Con 1 h, el personal de cocina, barra y salón tendrá que volver a iniciar sesión cada hora. Opciones: aceptarlo, aplicar 1 h solo a clientes, o añadir refresh tokens en otra tarea.
- [ ] ¿Deben los empleados tener fecha de nacimiento? Si es así, habría que añadirla al formulario de alta de `web-admin` y a `CreateEmployeeUseCase`.
- [ ] ¿Quieres configurar un runner de tests para Angular (Vitest, Jest o Karma)? Permitiría hacer TDD real en T11 y T12, que hoy se verifican con el build y en el navegador.
- [ ] ¿Es suficiente una contraseña de 6 caracteres, o quieres una política más estricta (longitud mayor, mayúsculas, números)?
- [ ] ¿Aprovechamos para unificar la lectura de `JWT_SECRET`, hoy duplicada en `BcryptAuthService.ts` y `middlewares.ts`, en un único módulo de configuración?
