import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

// Ejecutar dentro del contenedor tienda del proyecto Compose de pruebas.
test("Compra, reintento, reseña, reportes y reposición de inventario", async () => {
  assert.equal(
    process.env.PRUEBA_FORMA,
    "1",
    "Ejecuta esta prueba en la instancia aislada indicada en el README.",
  );
  const base = "http://127.0.0.1:8080/api/";
  const suffix = randomUUID();
  const password = randomUUID();
  async function request(
    path,
    { token, method = "GET", body, key, status = 200 } = {},
  ) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(token && { Authorization: "Bearer " + token }),
        ...(body && { "Content-Type": "application/json" }),
        ...(key && { "Idempotency-Key": key }),
      },
      body: body && JSON.stringify(body),
    });
    const result = await response.text();
    assert.equal(response.status, status, method + " " + path + " · " + result);
    return result && JSON.parse(result);
  }
  async function account(role) {
    const email = role + "-" + suffix + "@example.test";
    await request("users/auth/register", {
      method: "POST",
      body: { email, password, name: "Prueba " + role },
      status: 201,
    });
    if (role === "admin")
      execFileSync(process.execPath, ["frontend/administrador.mjs", email]);
    return (
      await request("users/auth/login", {
        method: "POST",
        body: { email, password },
      })
    ).token;
  }
  const customer = await account("cliente"),
    admin = await account("admin");
  await request("commerce/orders?scope=all", { token: customer, status: 403 });
  await request("commerce/reports/sales", { token: customer, status: 403 });
  const categories = await request("catalog/categories");
  assert.ok(categories.categories.length);
  const list = await request("catalog/products?q=Arco");
  const product = list.items.find((p) => p.name === "Audífonos Arco");
  assert.ok(product?.stock > 1);
  const stock = async () =>
    (await request("catalog/products/" + product._id)).stock;
  const before = await stock();
  const cart = await request("commerce/cart/items", {
    token: customer,
    method: "POST",
    body: { productId: product._id, quantity: 1 },
  });
  assert.equal(cart.items.length, 1);
  await request("commerce/cart/items/" + product._id, {
    token: customer,
    method: "PATCH",
    body: { quantity: 2 },
  });
  const body = {
      shippingAddress: { city: "Bogotá", address: "Dirección de prueba" },
    },
    key = randomUUID();
  const order = await request("commerce/orders", {
    token: customer,
    method: "POST",
    body,
    key,
    status: 201,
  });
  const repeated = await request("commerce/orders", {
    token: customer,
    method: "POST",
    body,
    key,
  });
  assert.equal(repeated._id, order._id);
  assert.equal(order.total, product.price * 2);
  assert.equal(await stock(), before - 2);
  assert.equal(
    (await request("commerce/cart", { token: customer })).items.length,
    0,
  );
  await request("commerce/reviews", {
    token: customer,
    method: "POST",
    body: {
      productId: product._id,
      rating: 5,
      comment: "Prueba de compra verificada.",
    },
    status: 201,
  });
  assert.ok(
    (await request("commerce/orders?scope=all", { token: admin })).some(
      (o) => o._id === order._id,
    ),
  );
  for (const report of [
    "sales",
    "top-products",
    "category-revenue",
    "frequent-customers",
    "low-stock",
  ]) {
    assert.ok(
      Array.isArray(
        await request("commerce/reports/" + report, { token: admin }),
      ),
    );
  }
  await request("commerce/orders/" + order._id + "/status", {
    token: admin,
    method: "PATCH",
    body: { status: "enviado" },
  });
  await request("commerce/orders/" + order._id + "/status", {
    token: customer,
    method: "PATCH",
    body: { status: "cancelado" },
  });
  assert.equal(await stock(), before);
  assert.equal(
    (await request("commerce/orders", { token: customer }))[0].status,
    "cancelado",
  );
});
