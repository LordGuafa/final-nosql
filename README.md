# Forma · Tienda NoSQL

Tienda web de comercio electrónico simulado del Grupo 7. La interfaz en español muestra precios en COP y se conecta al gateway del monorepo. El catálogo, los perfiles, los carritos, los pedidos y las reseñas se guardan en MongoDB. Las imágenes de la colección de ejemplo se sirven desde el proyecto.

[Instalación con Atlas](#ejecutar-la-tienda-con-mongodb-atlas) · [Recorrido de cliente](#recorrido-de-cliente) · [Acceso de administrador](#acceso-de-administrador) · [Láminas para proyectar](output/pdf/forma-sustentacion.pdf)

## Ejecutar la tienda con MongoDB Atlas

1. En Atlas elige el clúster del grupo o crea uno del nivel gratuito. En Database Access crea un usuario con el rol readWrite para tienda_nosql. En Network Access autoriza la IP pública del equipo que ejecuta Forma. Repite el paso en la red donde se presentará el proyecto.
2. En Connect → Drivers copia la URI SRV. En el archivo privado `.env` de la raíz coloca la línea siguiente con tus valores reales. Conserva las opciones de conexión que entregue Atlas y codifica los caracteres reservados del usuario o contraseña como componentes de URL.

   ```dotenv
   ATLAS_URI='mongodb+srv://USUARIO:CLAVE@HOST.mongodb.net/tienda_nosql?retryWrites=true&w=majority'
   ```

3. Con Docker en ejecución, desde la raíz del repositorio:

   ```sh
   docker compose -f compose.atlas.yml up -d --build
   ```

4. Abre [Forma](http://localhost:8080). Si otra instalación ya usa ese puerto, agrega `TIENDA_PORT=8081` a .env antes de arrancar y abre http://localhost:8081. Para revisar la conexión ejecuta `docker compose -f compose.atlas.yml logs catalogo`. El inicializador termina después de cargar las cuatro categorías y los 30 productos mediante inserciones idempotentes. En Atlas, Data Explorer muestra los documentos de tienda_nosql. Las cuentas y pedidos del antiguo volumen local requieren una migración independiente si el grupo quiere trasladarlos.
5. Para detener el servidor de la aplicación, usa `docker compose -f compose.atlas.yml down`. La base permanece en Atlas.

**Para la sustentación.** El navegador llama al servidor web en el computador de Nicolás. El gateway distribuye las peticiones y los servicios consultan MongoDB Atlas por Internet. Todos los equipos que usen la misma URI comparten inventario y pedidos. Antes del ensayo anota el stock y el total de ventas existentes. Una compra de una Lámpara Domo resta una unidad y suma $149.000 al reporte; cancelarla repone esa unidad y excluye su importe.

### Recorrido de cliente

1. Explora el catálogo, abre un producto y consulta sus imágenes, atributos y existencias. Puedes buscar por nombre, filtrar por categoría, precio o atributo y ordenar los resultados.
2. En **Mi cuenta**, elige **Crear cuenta**. Desde tu perfil puedes cambiar el nombre y guardar varias direcciones.
3. Agrega productos al **Carrito**, ajusta las cantidades y continúa al pago. Elige una dirección y aprueba el pago simulado. La opción de rechazo permite ensayar el flujo en la interfaz y deja el carrito intacto.
4. Consulta **Mis pedidos** para comprobar el importe, las líneas y el estado. Puedes reseñar un producto comprado o cancelar un pedido pagado o enviado para devolver sus unidades al inventario.

### Acceso de administrador

Registra una cuenta con tu correo. Desde la terminal del proyecto, sustituye el correo de ejemplo por el de esa cuenta:

```sh
docker compose -f compose.atlas.yml exec tienda node frontend/administrador.mjs tu-correo@example.com
```

Cierra sesión e ingresa de nuevo para obtener un token con el rol actualizado. **Administración** permite gestionar productos y categorías, ajustar stock, atender los pedidos de todos los clientes y consultar cinco reportes. El intervalo de fechas afecta a las ventas totales. Los rankings son históricos y el umbral se aplica al inventario actual. El registro público crea clientes.

### Integración y alcance

El frontend usa HTML, CSS y módulos JavaScript sin compilación ni dependencias de navegador. Con el backend de desarrollo ya operativo, también puedes ejecutar `node frontend/server.mjs` desde la raíz. Por defecto utiliza el gateway en `http://127.0.0.1:3000`. Admite `GATEWAY_URL` y `PORT`. La semilla del catálogo está en `frontend/demo/catalogo.js` y el cliente de inicialización la aplica sobre Atlas.

La API resuelve la búsqueda por nombre, categoría y precio y entrega ocho productos por página en el orden predeterminado. Cuando se solicita otro orden o un filtro por atributo, el frontend obtiene las páginas coincidentes, aplica la operación sobre todo el conjunto y muestra el resultado paginado. Las líneas y totales de un pedido proceden del servicio de comercio. Para completar ese flujo, el gateway reenvía `Idempotency-Key` y el listado de pedidos acepta `scope=all` con rol administrador. La sesión de la pestaña guarda el JWT y una clave de reintento durante la confirmación de compra.

El backend admite una reseña por cliente y producto. Actualmente guarda el comentario y la puntuación, pero carece de lectura de comentarios y de recálculo del promedio. Los pedidos aprobados se crean directamente como pagados. El rechazo simulado se resuelve antes de crear el pedido. La implementación actual de inventario usa reserva y compensación entre servicios, descritas más abajo.

### Prueba funcional reproducible

Las pruebas automatizadas usan MongoDB local aislado mediante compose.tienda.yml para evitar modificar los datos compartidos en Atlas. Primero establece `TIENDA_PORT=18080` en la terminal con la sintaxis de tu sistema indicada arriba. Después ejecuta:

```sh
docker compose -p forma-verificacion -f compose.tienda.yml up -d --build
docker compose -p forma-verificacion -f compose.tienda.yml exec -e PRUEBA_FORMA=1 tienda node --test frontend/pruebas/compra.mjs
docker compose -p forma-verificacion -f compose.tienda.yml down
```

Ejecuta la prueba cuando el catálogo responda. Crea cuentas de prueba, confirma un pedido, repite la petición con la misma clave, verifica el stock y el carrito, registra una reseña, comprueba permisos y reportes y cancela el pedido para verificar la reposición. La instancia principal queda disponible en su puerto original.

## Backend del proyecto

Implementación inicial del anteproyecto de comercio electrónico simulado con TypeScript, Express, Mongoose y MongoDB. Está organizada como cuatro procesos independientes: `gateway`, `users-service`, `catalog-service` y `commerce-service`. Cada servicio mantiene capas `domain`, `application`, `adapters` e `infrastructure` (la primera iteración concentra casos de uso HTTP en adapters y persistencia en infrastructure).

### Ejecutar los servicios por separado

Requisitos de desarrollo: Node 20+, pnpm 9+ y Docker. Copia `.env.example` a `.env` en la raíz y configura `JWT_SECRET` e `INTERNAL_SERVICE_TOKEN`. Define `DOTENV_CONFIG_PATH` con la ruta absoluta a ese archivo para que todos los servicios lo lean, aunque pnpm ejecute cada uno desde su propio directorio. En PowerShell usa `$env:DOTENV_CONFIG_PATH = (Resolve-Path .env).Path`. En Bash o Zsh usa `export DOTENV_CONFIG_PATH="$PWD/.env"`. Desde esa misma terminal ejecuta:

```bash
docker compose up -d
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

Los productos tienen atributos documentales flexibles. Las líneas de pedido y las direcciones se embeben y las reseñas guardan referencias. El catálogo define un índice de texto sobre el nombre e índices individuales sobre categoría y precio. Los pedidos tienen índices compuestos para el historial y la clave de confirmación. La reserva de inventario combina actualizaciones atómicas por producto y compensaciones entre servicios.

Commerce mantiene una outbox durable (`OrderCreated`, `OrderCancelled`) con reintentos exponenciales; el worker es opcional y no bloquea el arranque. La cancelación sólo permite al dueño o administrador, acepta `pagado`/`enviado`, y repone una vez mediante marcador idempotente. Reportes protegidos: `/reports/sales`, `/reports/top-products`, `/reports/category-revenue`, `/reports/frequent-customers` y `/reports/low-stock`.

El stock sigue estando en otro servicio: reserva/release no es una transacción distribuida y existe una ventana de compensación ante caída entre servicios. La outbox no sustituye un broker, no garantiza entrega exactamente una vez y requiere consumidor idempotente. Pago real, envío, mTLS, Redis para rate limiting y OpenTelemetry siguen fuera del alcance.
