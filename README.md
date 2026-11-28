# Tienda NoSQL — monorepo educativo

Implementación inicial del anteproyecto de comercio electrónico simulado con TypeScript, Express, Mongoose y MongoDB. Está organizada como cuatro procesos independientes: `gateway`, `users-service`, `catalog-service` y `commerce-service`. Cada servicio mantiene capas `domain`, `application`, `adapters` e `infrastructure` (la primera iteración concentra casos de uso HTTP en adapters y persistencia en infrastructure).

## Ejecutar

Requisitos: Node 20+, pnpm 9+ y Docker. Copiar `.env.example` a `.env`, cambiar `JWT_SECRET` e `INTERNAL_SERVICE_TOKEN`, iniciar MongoDB con `docker compose up -d`, y ejecutar:

```bash
pnpm install
pnpm run build
pnpm test
pnpm run dev
```

El gateway escucha en `3000`; los servicios en `3001`, `3002` y `3003`. La aplicación nunca guarda datos fuera de MongoDB. No se deben exponer directamente los servicios en producción: el gateway es la frontera pública.

## API principal

`POST /api/users/auth/register`, `POST /api/users/auth/login`, `GET/PATCH /api/users/me`; `GET /api/users/users` y administración de cuentas requieren administrador.

`GET /api/catalog/products?q=&categoryId=&minPrice=&maxPrice=&page=&limit=`, `GET /api/catalog/categories`; CRUD de productos/categorías y `POST /api/catalog/products/:id/stock` requieren `x-user-role: administrador` (normalmente inyectado por gateway).

`GET/POST/PATCH/DELETE /api/commerce/cart...`, `POST /api/commerce/orders`, `GET /api/commerce/orders`, `POST /api/commerce/reviews`, `GET /api/commerce/reports/sales`. La creación acepta `Idempotency-Key`.

Todos los errores usan `{error:{code,message}}`, se propaga `X-Correlation-ID`, hay CORS, rate limit básico y timeouts. Las contraseñas usan bcrypt y los JWT no se aceptan sin secreto configurado en producción. El gateway autentica las llamadas hacia los servicios con `INTERNAL_SERVICE_TOKEN`; los servicios no deben publicarse directamente.

## Pruebas MongoDB

La suite de integración se activa únicamente con `TEST_MONGO_URI` y se omite explícitamente si no está definida. Para levantar una instancia aislada (replica set para transacciones futuras): `docker compose -f docker-compose.test.yml up -d`, usar `TEST_MONGO_URI=mongodb://127.0.0.1:27018/tienda_test?replicaSet=rs0&directConnection=true` y ejecutar `pnpm --filter commerce-service test`; al terminar, `docker compose -f docker-compose.test.yml down -v` elimina el volumen de pruebas.

## Decisiones y pendientes

Productos tienen atributos documentales flexibles; líneas de pedido y direcciones se embeben; reseñas se referencian. Hay índices de texto, categoría/precio, usuario/fecha e idempotencia. La reserva de inventario usa actualizaciones atómicas por producto y compensación si falla: al estar en otro servicio no es una transacción MongoDB distribuida (frontera transaccional explícita). Para producción se recomienda saga/outbox, autenticación interna mTLS, Redis para rate limiting, JSON Schema MongoDB, refresh tokens y observabilidad OpenTelemetry.

Commerce mantiene una outbox durable (`OrderCreated`, `OrderCancelled`) con reintentos exponenciales; el worker es opcional y no bloquea el arranque. La cancelación sólo permite al dueño o administrador, acepta `pagado`/`enviado`, y repone una vez mediante marcador idempotente. Reportes protegidos: `/reports/sales`, `/reports/top-products`, `/reports/category-revenue`, `/reports/frequent-customers` y `/reports/low-stock`.

El stock sigue estando en otro servicio: reserva/release no es una transacción distribuida y existe una ventana de compensación ante caída entre servicios. La outbox no sustituye un broker, no garantiza entrega exactamente una vez y requiere consumidor idempotente. Pago real, envío, mTLS, Redis para rate limiting y OpenTelemetry siguen fuera del alcance.
