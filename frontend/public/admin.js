import {
  $,
  api,
  state,
  esc,
  icon,
  money,
  date,
  category,
  products,
  productImage,
  modal,
  field,
  area,
  bindForm,
  button,
  toast,
  confirmAction,
} from "./ui.js";
let stock = [],
  orders = [],
  users = [];
const tabs = {
  inventario: "Inventario",
  categorias: "Categorías",
  pedidos: "Pedidos",
  reportes: "Reportes",
};
const table = (head, rows) =>
  rows.length
    ? `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
    : '<p class="muted">Sin registros.</p>';
const title = (heading, action = "") =>
  `<div class="section-title"><h2>${heading}</h2>${action}</div>`;
const names = () => new Map(users.map((u) => [u.id, u.name]));
export async function admin(tab = "inventario", params) {
  if (!Object.hasOwn(tabs, tab)) tab = "inventario";
  state.categories = (await api("catalog/categories")).categories;
  let content = "";
  if (tab === "inventario") {
    stock = await products();
    content =
      title("Productos", button("Nuevo producto", "product", "", "btn")) +
      table(
        ["Producto", "Categoría", "Precio", "Unidades", "Acciones"],
        stock.map((p) => [
          `<div class="table-product"><div class="mini">${productImage(p)}</div>${esc(p.name)}</div>`,
          esc(category(p.categoryId)),
          money(p.price),
          p.stock,
          button("Editar", "product", p._id, "text-btn") +
            " " +
            button("Ajustar stock", "stock", p._id, "text-btn") +
            " " +
            button("Retirar", "retire", p._id, "text-btn"),
        ]),
      );
  } else if (tab === "categorias") {
    content =
      title("Categorías", button("Nueva categoría", "category", "", "btn")) +
      table(
        ["Nombre", "Descripción", "Acciones"],
        state.categories.map((c) => [
          esc(c.name),
          esc(c.description),
          button("Editar", "category", c._id, "text-btn") +
            " " +
            button("Eliminar", "del-category", c._id, "text-btn"),
        ]),
      );
  } else if (tab === "pedidos") {
    [orders, { users }] = await Promise.all([
      api("commerce/orders?scope=all"),
      api("users/users"),
    ]);
    const people = names();
    content =
      title("Pedidos de la tienda") +
      table(
        ["Pedido", "Cliente", "Total", "Estado", "Acciones"],
        orders.map((o) => [
          `<strong>#${esc(o._id.slice(-8))}</strong><br><small>${date(o.createdAt)}</small>`,
          esc(people.get(o.userId) || o.userId),
          money(o.total),
          esc(o.status),
          button("Ver pedido", "manage-order", o._id, "text-btn"),
        ]),
      );
  } else {
    content = await reports(params);
  }
  return `<div class="page-head"><h1>Administración</h1></div><nav class="chips admin-tabs" aria-label="Secciones administrativas">${Object.entries(
    tabs,
  )
    .map(
      ([key, name]) =>
        `<a class="chip ${key === tab ? "selected" : ""}" href="#admin/${key}">${name}</a>`,
    )
    .join("")}</nav>${content}`;
}
async function reports(params) {
  const from = params.get("desde") || "",
    to = params.get("hasta") || "";
  const threshold = params.get("umbral") || "5";
  const dates = new URLSearchParams();
  if (from) dates.set("start", new Date(from + "T00:00:00").toISOString());
  if (to) dates.set("end", new Date(to + "T23:59:59.999").toISOString());
  const [sales, top, categories, frequent, low, accounts] = await Promise.all([
    api("commerce/reports/sales?" + dates),
    api("commerce/reports/top-products"),
    api("commerce/reports/category-revenue"),
    api("commerce/reports/frequent-customers"),
    api(
      "commerce/reports/low-stock?threshold=" + encodeURIComponent(threshold),
    ),
    api("users/users"),
  ]);
  users = accounts.users;
  const people = names();
  return `${title("Ventas del periodo")}<form id="report-filter" class="inline-form">${field("Desde", "desde", from, 'type="date"')}${field("Hasta", "hasta", to, 'type="date"')}${field("Umbral de bajo stock", "umbral", threshold, 'type="number" min="0" max="100" required')}<button class="secondary" type="submit">Actualizar reportes</button><div class="error" role="alert"></div></form>
  <div class="stats"><div><small>Ingresos del periodo</small><strong>${money(sales[0]?.revenue || 0)}</strong></div><div><small>Pedidos del periodo</small><strong>${sales[0]?.orders || 0}</strong></div></div>
  ${title("Productos más vendidos · histórico")}${table(
    ["Producto", "Unidades", "Ingresos"],
    top.map((r) => [esc(r.name), r.units, money(r.revenue)]),
  )}
  ${title("Ingresos por categoría · histórico")}${table(
    ["Categoría", "Ingresos"],
    categories.map((r) => [esc(category(r._id)), money(r.revenue)]),
  )}
  ${title("Clientes frecuentes · histórico")}${table(
    ["Cliente", "Pedidos", "Ingresos"],
    frequent.map((r) => [
      esc(people.get(r._id) || r._id),
      r.orders,
      money(r.revenue),
    ]),
  )}
  ${title("Inventario bajo")}${table(
    ["Producto", "Categoría", "Unidades"],
    low.map((r) => [esc(r.name), esc(category(r.categoryId)), r.stock]),
  )}`;
}
export function bindReports() {
  if (!$("#report-filter")) return;
  bindForm("#report-filter", async (d) => {
    if (d.desde && d.hasta && d.desde > d.hasta)
      throw new Error(
        "La fecha final debe ser igual o posterior a la inicial.",
      );
    location.hash = "admin/reportes?" + new URLSearchParams(d);
  });
}
export function adminAction(action, id, refresh) {
  const p = stock.find((p) => p._id === id) || {};
  const c = state.categories.find((c) => c._id === id) || {};
  const done = async (msg) => {
    await refresh();
    $("#modal").close();
    toast(msg);
  };
  if (action === "product") {
    if (!state.categories.length)
      throw new Error("Crea una categoría antes del primer producto.");
    modal(
      id ? "Editar producto" : "Nuevo producto",
      `<form id="edit">${field("Nombre", "name", p.name, 'required minlength="2"')}${area("Descripción", "description", p.description)}
    <label>Categoría<select name="categoryId" required>${state.categories.map((c) => `<option value="${esc(c._id)}" ${c._id === p.categoryId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
    ${field("Precio (COP)", "price", p.price, 'type="number" min="0" step="0.01" required')}${id ? "" : field("Unidades iniciales", "stock", 0, 'type="number" min="0" required')}
    ${area("Atributos (objeto JSON)", "attributes", JSON.stringify(p.attributes || {}, null, 2), 'rows="3"')}${area("Imágenes (una URL por línea)", "images", (p.images || []).join("\n"))}<button type="submit" class="btn">Guardar producto</button></form>`,
    );
    bindForm("#edit", async (d) => {
      let attributes;
      try {
        attributes = JSON.parse(d.attributes || "{}");
      } catch {
        throw new Error("Revisa el formato JSON de los atributos.");
      }
      if (
        !attributes ||
        Array.isArray(attributes) ||
        typeof attributes !== "object"
      )
        throw new Error("Los atributos deben ser un objeto JSON.");
      const images = d.images
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (images.some((s) => !/^(https?:\/\/|\/assets\/[\w.-]+$)/i.test(s)))
        throw new Error("Usa una URL http(s) o una ruta /assets/ por imagen.");
      const data = {
        name: d.name.trim(),
        description: d.description,
        categoryId: d.categoryId,
        price: Number(d.price),
        attributes,
        images,
      };
      if (!id) data.stock = Number(d.stock);
      await api(
        "catalog/products" + (id ? "/" + id : ""),
        id ? "PATCH" : "POST",
        data,
      );
      await done("Producto guardado.");
    });
  } else if (action === "stock") {
    modal(
      "Ajustar inventario",
      `<p>${esc(p.name)} · ${p.stock} unidades actuales</p><form id="edit">${field("Unidades a sumar o restar", "delta", "", 'type="number" min="-' + p.stock + '" required placeholder="Ej. 5 o -2"')}<button class="btn" type="submit">Aplicar ajuste</button></form>`,
    );
    bindForm("#edit", async (d) => {
      await api("catalog/products/" + id + "/stock", "POST", {
        delta: Number(d.delta),
      });
      await done("Inventario actualizado.");
    });
  } else if (action === "retire") {
    confirmAction(
      "Retirar producto",
      p.name + " dejará de aparecer en el catálogo.",
      "Retirar",
      async () => {
        await api("catalog/products/" + id, "DELETE");
        await refresh();
      },
    );
  } else if (action === "category") {
    modal(
      id ? "Editar categoría" : "Nueva categoría",
      `<form id="edit">${field("Nombre", "name", c.name, 'required minlength="2"')}${area("Descripción", "description", c.description)}<button class="btn" type="submit">Guardar categoría</button></form>`,
    );
    bindForm("#edit", async (d) => {
      await api(
        "catalog/categories" + (id ? "/" + id : ""),
        id ? "PATCH" : "POST",
        d,
      );
      await done("Categoría guardada.");
    });
  } else if (action === "del-category") {
    confirmAction(
      "Eliminar categoría",
      c.name + " se eliminará de la tienda.",
      "Eliminar",
      async () => {
        const result = await api("catalog/products?limit=1&categoryId=" + id);
        if (result.total)
          throw new Error(
            "Reasigna los productos activos de esta categoría antes de eliminarla.",
          );
        await api("catalog/categories/" + id, "DELETE");
        await refresh();
      },
    );
  } else if (action === "manage-order") {
    const o = orders.find((o) => o._id === id);
    const next =
      { pagado: ["enviado", "cancelado"], enviado: ["entregado", "cancelado"] }[
        o.status
      ] || [];
    modal(
      "Pedido #" + id.slice(-8),
      `<p>${esc(o.shippingAddress?.address)} · ${esc(o.shippingAddress?.city)}</p>${o.items.map((i) => `<div class="line"><span>${i.quantity} × ${esc(i.name)}</span><strong>${money(i.quantity * i.price)}</strong></div>`).join("")}<p>Estado actual: <strong>${esc(o.status)}</strong></p>
    ${next.length ? `<form id="edit"><label>Cambiar estado<select name="status">${next.map((v) => `<option>${v}</option>`).join("")}</select></label><button type="submit" class="btn">Confirmar cambio</button></form>` : ""}`,
    );
    if (next.length)
      bindForm("#edit", async (d) => {
        await api("commerce/orders/" + id + "/status", "PATCH", d);
        await done("Estado actualizado.");
      });
  }
}
