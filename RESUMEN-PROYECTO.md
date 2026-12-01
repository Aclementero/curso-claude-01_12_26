# Resumen del proyecto: Resttek

Resttek es una plataforma para la gestión de restaurantes. Tiene tres aplicaciones web (administración, personal del restaurante y clientes) que se conectan a una única API REST con base de datos SQLite.

Este documento explica qué hace el sistema, cómo está construido y qué conviene saber antes de tocar el código. Para instrucciones de instalación paso a paso, consulta el [README.md](README.md). Para el detalle técnico, consulta la carpeta [docs/](docs/).

---

## 1. ¿Qué problema resuelve?

Un restaurante necesita, como mínimo:

- Gestionar su **carta** (platos, precios, categorías, disponibilidad).
- Controlar los **ingredientes** y la relación con cada plato.
- Gestionar a su **personal** y sus permisos.
- Recibir **pedidos** de los clientes y seguir su preparación en cocina, barra y sala.

Resttek cubre estas necesidades con un flujo completo: el cliente pide desde su móvil u ordenador, la cocina y la barra ven el pedido gracias a un refresco periódico (polling, no tiempo real) y el camarero marca lo que entrega.

---

## 2. Componentes

| Paquete | Tipo | Puerto | Quién lo usa | Qué hace |
| --- | --- | --- | --- | --- |
| `packages/api` | API Node.js (Express 5 + TypeScript) | 3000 | Lo consumen las tres apps | Lógica de negocio, autenticación, persistencia en SQLite |
| `packages/web-admin` | Angular 21 | 4200 | Administradores y gerentes | Gestión de restaurantes, carta, ingredientes y empleados |
| `packages/web-empleados` | Angular 21 | 4201 | Cocineros, camareros y gerentes | Vistas operativas: cocina, barra y salón |
| `packages/web-clientes` | Angular 21 | 4202 | Clientes finales | Ver restaurantes, consultar la carta, hacer pedidos y seguir su estado |
| `packages/web-shared` | Librería Angular | — | Las tres webs | Autenticación, interceptores HTTP, login, registro y estilos comunes |

Los frontales no hablan directamente con la base de datos. Todas las peticiones pasan por la API, y en desarrollo el servidor de cada frontal redirige `/api` a `http://localhost:3000`.

---

## 3. Qué puede hacer cada rol

El sistema tiene cinco roles. El valor que se guarda en la base de datos está en inglés o en el idioma original del rol, y la interfaz lo traduce.

| Rol (valor) | Quién es | Dónde trabaja | Qué puede hacer |
| --- | --- | --- | --- |
| `admin` | Administrador del sistema | web-admin | Crear y editar restaurantes, crear y consultar empleados, gestionar ingredientes |
| `manager` (“gerente”) | Responsable de un restaurante | web-admin, web-empleados | Gestionar los platos de su restaurante; ver cocina, barra y salón |
| `cocinero` | Personal de cocina | web-empleados (cocina) | Ver ingredientes, avanzar pedidos a “preparando” y “listo” |
| `camarero` | Personal de sala y barra | web-empleados (barra, salón) | Ver la carta, marcar pedidos como “entregado” |
| `cliente` | Cliente final | web-clientes | Registrarse, ver restaurantes y carta, hacer pedidos, consultar sus pedidos |

> **Importante**: el menú de cada aplicación solo muestra opciones. La restricción efectiva la aplica la API: `authorize()` en las rutas de restaurantes, empleados, platos e ingredientes, y las reglas por rol de `services/order-item-permissions.ts` para cambiar el estado de los pedidos. En `web-empleados`, además, un guard de rol impide entrar en vistas que no corresponden al rol del usuario.

---

## 4. Flujo principal: de un pedido a su entrega

1. **Login o registro del cliente.** El cliente se registra en `web-clientes`. La API crea una fila en `employees` con `role = 'cliente'` y devuelve un JWT de 8 horas.
2. **Consulta de la carta.** La app pide los restaurantes y la carta a los endpoints públicos (`/api/v1/public/...`), que no requieren autenticación.
3. **Creación del pedido.** Al confirmar, la app envía los platos al endpoint `POST /api/v1/orders`. El identificador del cliente se toma del token, no del cuerpo de la petición.
4. **Expansión de cantidades.** Un ítem con cantidad 3 se guarda como **tres filas independientes** de `order_items` con cantidad 1. Así cada unidad puede tener su propio estado.
5. **Cocina.** `web-empleados` (vista cocina) lee los pedidos activos del restaurante y cambia el estado de cada ítem: `pendiente → preparando → listo`.
6. **Barra y sala.** La vista de barra y salón muestra lo que está listo. El camarero marca el ítem como `entregado`, y deja de aparecer en las vistas activas.
7. **Seguimiento del cliente.** `web-clientes` consulta periódicamente sus pedidos (cada 10 s en la lista y cada 5 s en el detalle) para mostrar el progreso.

### Estados de un ítem de pedido

| Estado | Significado | Lo cambia |
| --- | --- | --- |
| `pendiente` | Recién pedido | Estado inicial, automático |
| `preparando` | En preparación | Cocinero |
| `listo` | Preparado, pendiente de servir | Cocinero |
| `entregado` | Servido al cliente | Camarero |

---

## 5. Modelo de datos

La base de datos SQLite tiene seis tablas. El esquema completo está en [docs/dominio/modelo-datos.md](docs/dominio/modelo-datos.md).

| Tabla | Contenido | Relaciones principales |
| --- | --- | --- |
| `restaurants` | Datos del restaurante: nombre, dirección, contacto, propietario, logo | Padre de empleados, ingredientes, platos y pedidos |
| `employees` | **Todos los usuarios**, incluidos los clientes | Pertenece opcionalmente a un restaurante (`null` para admin y cliente) |
| `ingredients` | Ingredientes con unidad y stock actual | Pertenece a un restaurante |
| `dishes` | Platos con precio, categoría y disponibilidad | Pertenece a un restaurante |
| `dish_ingredients` | Qué ingredientes lleva cada plato y en qué cantidad | Relación N:M entre platos e ingredientes |
| `orders` | Cabecera de un pedido (restaurante, mesa y cliente opcionales) | Pertenece a un restaurante |
| `order_items` | Cada unidad pedida, con su estado y notas | Pertenece a un pedido y referencia un plato |

Particularidades:

- **No hay tabla de clientes.** Un cliente es un `employee` con rol `cliente`.
- **Los IDs son UUID v4**, salvo los restaurantes de prueba del seed (`rest-1`, `rest-2`).
- **Las fechas se guardan como texto ISO 8601.**
- **Las tablas se crean al arrancar la API** con `CREATE TABLE IF NOT EXISTS`. No hay sistema de migraciones: si cambias el esquema en una base ya creada, hay que borrar `packages/api/resttek.db` y volver a ejecutar el seed.

---

## 6. La API

Todas las rutas cuelgan de `/api/v1`, salvo el healthcheck (`/health`). Agrupadas por dominio:

| Área | Rutas principales | Acceso |
| --- | --- | --- |
| Autenticación | `POST /auth/login`, `POST /auth/register` | Público |
| Carta pública | `GET /public/restaurants`, `GET /public/restaurants/:id/dishes` | Público |
| Restaurantes | `GET/POST /restaurants`, `GET/PUT /restaurants/:id` | Admin para crear y editar |
| Empleados | `GET/POST /employees`, `GET /restaurants/:id/employees` | Solo admin |
| Platos | CRUD en `/restaurants/:id/dishes` | Admin y manager para escribir; también camarero y cocinero para leer |
| Ingredientes | CRUD en `/restaurants/:id/ingredients` | Solo admin para escribir; admin, manager y cocinero para leer |
| Pedidos | `POST /orders`, `GET /orders/mine` | Cualquier usuario autenticado (cliente) |
| Pedidos activos | `GET /orders/active` | Personal (admin, gerente, camarero, cocinero) de su propio restaurante |
| Pedido por id | `GET /orders/:id` | El cliente dueño del pedido, el personal de ese restaurante o el admin |
| Estado de un ítem | `PATCH .../items/:itemId/status` | Personal del restaurante del pedido, según rol y categoría del plato |

Detalles que conviene conocer:

- `GET /restaurants` devuelve **todos** los restaurantes si el rol es `admin`. Para el resto, devuelve solo el restaurante asignado al usuario, o una lista vacía.
- `GET /orders/active` requiere el parámetro `?restaurantId=`. Devuelve los pedidos con al menos un ítem que no esté `entregado`.
- Los errores siguen un formato único: `{ error, message }`. El código HTTP depende del tipo de error (404 para no encontrado, 401 para credenciales incorrectas, 400 para validaciones y 500 para lo demás).

---

## 7. Arquitectura interna

### API

La API combina **dos estilos**, y conviene identificar cuál aplica antes de modificar un dominio:

- **Contexto `employee`** (empleados, autenticación y roles): arquitectura hexagonal con DDD. Tiene capas de dominio (entidad `Employee` con `create()`, value objects `Email` y `Role`), aplicación (casos de uso con un método `execute()`) e infraestructura (repositorio SQLite, servicio bcrypt y controladores).
- **Resto de dominios** (restaurantes, platos, ingredientes y pedidos): organización por carpetas según el tipo de fichero, `models/`, `repositories/`, `services/`, `controllers/` y `routes/`.

Otros elementos transversales:

- **Autenticación**: JWT firmado con `JWT_SECRET`. El token contiene `id`, `role` y `restaurantId`, y caduca a las 8 horas. Las contraseñas se guardan con bcrypt (10 rondas).
- **Middlewares**: `authenticate` valida el token; `authorize(roles)` comprueba el rol.
- **Errores**: las clases de error extienden `AppError`, y el manejador global elige el código HTTP según el nombre de la clase.
- **Base de datos**: una única instancia `dbConfig`. Usa `:memory:` cuando `NODE_ENV=test`.

### Frontales

- **Angular 21** con componentes standalone, **signals** y detección de cambios sin zone.js (`provideZonelessChangeDetection()`).
- **Estado**: en `web-admin` y `web-empleados` cada funcionalidad tiene un *store* con signals privadas de solo lectura. En `web-clientes` apenas hay stores: los componentes llaman a los servicios directamente, y el único store (`CartStore`) es local.
- **Librería compartida**: `web-shared` se consume como código fuente, no como paquete compilado. Contiene el `AuthStore`, el `AuthService`, el `authGuard`, los interceptores (añadir el token y gestionar errores 401) y los componentes de login y registro.
- **Actualizaciones**: no hay websockets. `web-empleados` consulta los pedidos cada 30 segundos y `web-clientes` lo hace cada 5 y 10 segundos.

---

## 8. Puesta en marcha

Resumen rápido (detalle en el [README.md](README.md)):

```bash
npm install          # instala todos los workspaces
npm run seed         # crea datos de prueba y muestra las credenciales
npm run dev:api      # API en http://localhost:3000
npm run dev:admin    # en otra terminal: admin en http://localhost:4200
npm run dev:empleados
npm run dev:clientes
npm test             # tests de la API
```

Requisitos: Node.js 22 o superior y npm 10 o superior.

Las credenciales de prueba aparecen en el README. Cada contraseña coincide con el email del usuario. Son datos de desarrollo: no deben usarse en ningún entorno real.

---

## 9. Limitaciones y puntos de atención

Lo que hay que tener en cuenta antes de considerar el proyecto listo para producción:

- **Aislamiento por restaurante y por cliente.** Las rutas de platos, ingredientes, empleados y restaurantes comprueban con `restrictToOwnRestaurant` que el restaurante de la URL sea el del usuario (el admin pasa siempre). Los pedidos se controlan en el controlador y el servicio (`services/access-control.ts` y `services/order-item-permissions.ts`). Cualquier cambio en estos permisos debe hacerse ahí.
- **Secreto JWT por defecto.** Si no se define `JWT_SECRET`, se usa un valor fijo en el código. Ese valor aparece en dos ficheros que deben mantenerse sincronizados.
- **Sin tests de integración HTTP.** `supertest` está instalado pero no se usa. Las rutas, los middlewares y el manejador de errores no tienen cobertura automatizada.
- **Sin migraciones.** Cambiar el esquema obliga a recrear la base de datos.
- **Gestión de errores inconsistente.** `OrderController` no delega en el manejador global, así que un mismo error puede devolver 404 en una ruta y 400 en otra.
- **Sin lint ni tests en frontales.** Solo `web-clientes` tiene Prettier, sin script en npm.
- **Guard de rol solo en el frontend de empleados.** `web-admin` protege sus rutas solo con `authGuard` (sesión), sin comprobar el rol, así que cualquier usuario con sesión puede abrir sus vistas. La API sigue siendo la que impide las operaciones no permitidas.
- **Ruta comodín.** `web-empleados` y `web-admin` definen una ruta `**` para URLs desconocidas. `web-clientes` no define ninguna, así que una URL inexistente no muestra una página de error.

---

## 10. Estructura del repositorio

```
base-curso-desarrollo-con-ia/
├── README.md                  Guía de instalación y primer recorrido
├── CLAUDE.md                  Guía para instancias de Claude Code
├── RESUMEN-PROYECTO.md        Este documento
├── package.json               Workspaces npm y scripts de la raíz
├── docs/
│   ├── arquitectura/          Arquitectura general, API y frontend
│   └── dominio/               Glosario y modelo de datos
├── scripts/                   Script para crear issues de GitHub a partir de un JSON
└── packages/
    ├── api/                   API Express + SQLite
    ├── web-admin/             Panel de administración
    ├── web-empleados/         App de cocina, barra y salón
    ├── web-clientes/          App de pedidos para clientes
    └── web-shared/            Librería compartida Angular
```

---

## 11. Glosario rápido

| Término | Significado en el proyecto |
| --- | --- |
| **Carta** | Conjunto de platos de un restaurante |
| **Plato (Dish)** | Producto que el cliente puede pedir |
| **Ingrediente** | Materia prima que usa un plato, con unidad y stock |
| **Pedido (Order)** | Conjunto de ítems pedidos por un cliente en un restaurante |
| **Ítem (OrderItem)** | Una unidad de un plato dentro de un pedido, con su estado |
| **Workspace** | Paquete dentro del monorepo gestionado por npm |
| **JWT** | Token firmado que identifica al usuario en cada petición |
| **Seed** | Script que crea datos de prueba en la base de datos |
