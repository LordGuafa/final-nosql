# Forma · Tienda NoSQL

Tienda web de comercio electrónico simulado del Grupo 7. La interfaz en español muestra precios en COP y se conecta al gateway del monorepo. El catálogo, los perfiles, los carritos, los pedidos y las reseñas se guardan en MongoDB. Las imágenes de la colección de ejemplo se sirven desde el proyecto.

## Ejecutar la tienda completa

Instala Docker con Compose v2 (Docker Desktop con contenedores Linux en Windows o macOS). Con Docker en ejecución, abre una terminal en la carpeta que contiene este README y ejecuta:

```sh
docker compose -f compose.tienda.yml up -d --build
```

Abre [Forma en localhost:8080](http://localhost:8080). La primera ejecución necesita Internet para descargar las imágenes y las dependencias. El contenedor compila los cuatro servicios y sirve el frontend en el mismo origen. El volumen nuevo de MongoDB recibe 30 productos con atributos e imágenes en cuatro categorías. Los arranques posteriores conservan el inventario, las cuentas y las compras. El proyecto Compose se llama `forma-tienda` y utiliza su propio volumen de datos.

Para detenerla conservando los datos, ejecuta `docker compose -f compose.tienda.yml down`. Para volver a abrirla, usa el comando de arranque. Si el puerto 8080 está ocupado, define `TIENDA_PORT` en tu terminal (p. ej., `$env:TIENDA_PORT="8081"` en PowerShell o `export TIENDA_PORT=8081` en Bash). Si el catálogo tarda en responder, consulta `docker compose -f compose.tienda.yml logs --tail 40` y pulsa **Reintentar**. Los servicios internos y la base de datos solo son accesibles desde la red de Compose.

### Recorrido de cliente

1. Explora el catálogo, abre un producto y consulta sus imágenes, atributos y existencias. Puedes buscar por nombre, filtrar por categoría, precio o atributo y ordenar los resultados.
2. En **Mi cuenta**, elige **Crear cuenta**. Desde tu perfil puedes cambiar el nombre y guardar varias direcciones.
3. Agrega productos al **Carrito**, ajusta las cantidades y continúa al pago. Elige una dirección y aprueba el pago simulado. La opción de rechazo permite ensayar el flujo en la interfaz y deja el carrito intacto.
4. Consulta **Mis pedidos** para comprobar el importe, las líneas y el estado. Puedes reseñar un producto comprado o cancelar un pedido pagado o enviado para devolver sus unidades al inventario.

### Acceso de administrador

Registra una cuenta con tu correo. Desde la terminal del proyecto, sustituye el correo de ejemplo por el de esa cuenta:

```sh
docker compose -f compose.tienda.yml exec tienda node frontend/administrador.mjs tu-correo@example.com
```

Cierra sesión e ingresa de nuevo para obtener un token con el rol actualizado. **Administración** permite gestionar productos y categorías, ajustar stock, atender los pedidos de todos los clientes y consultar cinco reportes. El intervalo de fechas afecta a las ventas totales. Los rankings son históricos y el umbral se aplica al inventario actual. El registro público crea clientes.

### Integración y alcance

El frontend usa HTML, CSS y módulos JavaScript sin compilación ni dependencias de navegador. Con el backend de desarrollo ya operativo, también puedes ejecutar `node frontend/server.mjs` desde la raíz. Por defecto utiliza el gateway en `http://127.0.0.1:3000`. Admite `GATEWAY_URL` y `PORT`. La semilla del catálogo está en `frontend/demo/catalogo.js` y el arranque con Compose la aplica sobre su volumen nuevo.

La API resuelve la búsqueda por nombre, categoría y precio y entrega ocho productos por página en el orden predeterminado. Cuando se solicita otro orden o un filtro por atributo, el frontend obtiene las páginas coincidentes, aplica la operación sobre todo el conjunto y muestra el resultado paginado. Las líneas y totales de un pedido proceden del servicio de comercio. Para completar ese flujo, el gateway reenvía `Idempotency-Key` y el listado de pedidos acepta `scope=all` con rol administrador. La sesión de la pestaña guarda el JWT y una clave de reintento durante la confirmación de compra.

El backend admite una reseña por cliente y producto. Actualmente guarda el comentario y la puntuación, pero carece de lectura de comentarios y de recálculo del promedio. Los pedidos aprobados se crean directamente como pagados. El rechazo simulado se resuelve antes de crear el pedido. La implementación actual de inventario usa reserva y compensación entre servicios, descritas más abajo.

### Prueba funcional reproducible

Usa otra instancia de Compose con volúmenes independientes. Primero establece `TIENDA_PORT=18080` en la terminal con la sintaxis de tu sistema indicada arriba. Después ejecuta:

```sh
docker compose -p forma-verificacion -f compose.tienda.yml up -d --build
docker compose -p forma-verificacion -f compose.tienda.yml exec -e PRUEBA_FORMA=1 tienda node --test frontend/pruebas/compra.mjs
docker compose -p forma-verificacion -f compose.tienda.yml down
```

Ejecuta la prueba cuando el catálogo responda. Crea cuentas de prueba, confirma un pedido, repite la petición con la misma clave, verifica el stock y el carrito, registra una reseña, comprueba permisos y reportes y cancela el pedido para verificar la reposición. La instancia principal queda disponible en su puerto original.

## Backend del proyecto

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
