import {
  $,
  api,
  state,
  esc,
  icon,
  money,
  date,
  productImage,
  modal,
  field,
  area,
  bindForm,
  button,
  blank,
  toast,
  total,
  confirmAction,
} from "./ui.js";

export function auth(after, register = false) {
  modal(
    register ? "Crear una cuenta" : "Iniciar sesión",
    `<form id="auth">${register ? field("Nombre", "name", "", 'required minlength="2" autocomplete="name"') : ""}
  ${field("Correo electrónico", "email", "", 'type="email" required autocomplete="email"')}
  ${field("Contraseña", "password", "", 'type="password" required ' + (register ? 'minlength="8" autocomplete="new-password" placeholder="Mínimo 8 caracteres"' : 'autocomplete="current-password"'))}
  <button class="btn" type="submit">${register ? "Crear cuenta" : "Ingresar"}</button></form>
  <p class="switch">${register ? "¿Ya tienes una cuenta?" : "¿Primera vez en Forma?"} <button id="change-auth" class="text-btn">${register ? "Iniciar sesión" : "Crear cuenta"}</button></p>`,
  );
  $("#change-auth").onclick = () => auth(after, !register);
  bindForm("#auth", async (data) => {
    const email = data.email.trim().toLowerCase();
    if (register)
      await api("users/auth/register", "POST", {
        name: data.name.trim(),
        email,
        password: data.password,
      });
    const result = await api("users/auth/login", "POST", {
      email,
      password: data.password,
    });
    state.token = result.token;
    state.user = result.user;
    sessionStorage.setItem("forma-token", state.token);
    $("#modal").close();
    window.dispatchEvent(new Event("identity"));
    state.cart = await api("commerce/cart");
    window.dispatchEvent(new Event("identity"));
    await after();
  });
}
export async function add(id, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1)
    throw new Error("Ingresa una cantidad válida.");
  const [p, cart] = await Promise.all([
    api("catalog/products/" + id),
    api("commerce/cart"),
  ]);
  const current = cart.items.find((i) => i.productId === id)?.quantity || 0;
  if (current + quantity > p.stock)
    throw new Error(
      `Solo quedan ${p.stock} unidades. Ya tienes ${current} en tu carrito.`,
    );
  state.cart = await api("commerce/cart/items", "POST", {
    productId: id,
    quantity,
  });
  window.dispatchEvent(new Event("identity"));
  toast("Agregado a tu carrito · " + p.name);
}
export async function bag() {
  const cart = await api("commerce/cart");
  state.cart = cart;
  const rows = await Promise.all(
    cart.items.map(async (item) => {
      let p;
      try {
        p = await api("catalog/products/" + item.productId);
      } catch {
        p = null;
      }
      if (p) state.products.set(p._id, p);
      else state.products.delete(item.productId);
      return `<article class="bag-row"><div class="mini">${productImage(p || { name: item.name })}</div><div><h3>${esc(item.name)}</h3><small>${money(item.price)} por unidad</small>
    ${!p || item.quantity > p.stock ? '<p class="error">Revisa la disponibilidad de este artículo.</p>' : ""}
    <div class="stepper">${button(icon("minus") + '<span class="sr">Disminuir cantidad</span>', "less", item.productId, "round")}<span>${item.quantity}</span>${button(icon("plus") + '<span class="sr">Aumentar cantidad</span>', "more", item.productId, "round")}</div></div>
    <div class="row-end"><strong>${money(item.quantity * item.price)}</strong>${button("Quitar", "remove", item.productId, "text-btn")}</div></article>`;
    }),
  );
  return `<div class="page-head"><h1>Mi carrito</h1></div>${rows.length ? `<div class="split"><div>${rows.join("")}</div><aside class="panel"><h2>Resumen</h2><div class="line"><span>Artículos</span><b>${cart.items.reduce((s, i) => s + i.quantity, 0)}</b></div><div class="line"><span>Total</span><strong>${money(total(cart.items))}</strong></div><button class="btn wide" data-action="checkout" ${cart.items.some((i) => !state.products.has(i.productId) || state.products.get(i.productId).stock < i.quantity) ? "disabled" : ""}>Continuar al pago</button><small>Compra simulada en pesos colombianos.</small></aside></div>` : blank("Tu carrito está vacío", "Los artículos que agregues desde el catálogo aparecerán aquí.")}`;
}
export async function changeCart(action, id, refresh) {
  const item = state.cart.items.find((i) => i.productId === id);
  const path = "commerce/cart/items/" + id;
  if (action === "remove") state.cart = await api(path, "DELETE");
  else {
    const quantity = item.quantity + (action === "more" ? 1 : -1);
    if (quantity < 1) {
      toast("Usa ${Quitar» para retirar este artículo.");
      return;
    }
    if (action === "more" && quantity > (state.products.get(id)?.stock || 0))
      throw new Error("Alcanzaste el inventario disponible.");
    state.cart = await api(path, "PATCH", { quantity });
  }
  window.dispatchEvent(new Event("identity"));
  await refresh();
}
export function checkout() {
  const addresses = state.user.addresses || [];
  const first = addresses[0] || {};
  modal(
    "Confirmar compra",
    `<form id="checkout">${addresses.length ? `<label>Dirección guardada<select id="saved">${addresses.map((a, i) => `<option value="${i}">${esc(a.label)} · ${esc(a.city)}</option>`).join("")}<option value="">Otra dirección</option></select></label>` : ""}
  ${field("Ciudad", "city", first.city, 'required autocomplete="address-level2"')}${field("Dirección de envío", "address", first.address, 'required autocomplete="street-address"')}
  <label>Pago simulado<select name="payment"><option value="ok">Aprobar pago de prueba</option><option value="reject">Rechazar pago de prueba</option></select></label>
  <div class="line"><span>Total</span><strong>${money(total(state.cart.items))}</strong></div><button class="btn" type="submit">Confirmar pedido</button></form>`,
  );
  if ($("#saved"))
    $("#saved").onchange = (e) => {
      const a = addresses[e.target.value] || {};
      $("#checkout").elements.city.value = a.city || "";
      $("#checkout").elements.address.value = a.address || "";
    };
  bindForm("#checkout", async (d) => {
    if (d.payment === "reject")
      throw new Error("Pago de prueba rechazado. Tu carrito se conserva.");
    const shippingAddress = { city: d.city.trim(), address: d.address.trim() };
    if (!shippingAddress.city || !shippingAddress.address)
      throw new Error("Completa la ciudad y la dirección.");
    const slot = "forma-checkout-" + state.user.id;
    const attemptData = JSON.stringify([
      state.cart._id,
      state.cart.updatedAt,
      state.cart.items.map((i) => [i.productId, i.quantity]),
      shippingAddress,
    ]);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(attemptData),
    );
    const signature = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    let attempt = JSON.parse(sessionStorage.getItem(slot) || "null");
    if (attempt?.signature !== signature) {
      attempt = { signature, key: crypto.randomUUID() };
      sessionStorage.setItem(slot, JSON.stringify(attempt));
    }
    await api(
      "commerce/orders",
      "POST",
      { shippingAddress },
      { "Idempotency-Key": attempt.key },
    );
    sessionStorage.removeItem(slot);
    state.cart = { items: [] };
    $("#modal").close();
    toast("Compra confirmada. Tu pedido ya está registrado.");
    location.hash = "#pedidos";
  });
}
export async function orders() {
  const list = await api("commerce/orders");
  return `<div class="page-head"><h1>Mis pedidos</h1></div>${
    list.length
      ? list
          .map(
            (
              o,
            ) => `<article class="order"><div class="order-head"><div><small>${esc(date(o.createdAt))}</small><h3>Pedido #${esc(o._id.slice(-8).toUpperCase())}</h3></div><span class="status">${esc(o.status)}</span></div>
  ${o.items.map((i) => `<div class="line"><span>${i.quantity} × ${esc(i.name)}</span><span>${money(i.price * i.quantity)}</span>${o.status !== "cancelado" ? button("Reseñar", "review", i.productId, "text-btn") : ""}</div>`).join("")}
  <div class="line"><span>Envío a ${esc(o.shippingAddress?.address)}, ${esc(o.shippingAddress?.city)}</span><strong>${money(o.total)}</strong></div>
  <small>Identificador: ${esc(o._id)}</small> ${["pagado", "enviado"].includes(o.status) ? button("Cancelar pedido", "cancel", o._id, "text-btn") : ""}</article>`,
          )
          .join("")
      : blank(
          "Aún no tienes pedidos",
          "Aquí podrás consultar tus compras, seguir su estado y reseñar tus productos.",
        )
  }`;
}
export function cancel(id, refresh) {
  confirmAction(
    "Cancelar pedido",
    "Los artículos volverán al inventario.",
    "Confirmar cancelación",
    async () => {
      await api("commerce/orders/" + id + "/status", "PATCH", {
        status: "cancelado",
      });
      await refresh();
      toast("Pedido cancelado.");
    },
  );
}
export function review(id) {
  modal(
    "Reseñar producto",
    `<form id="review"><label>Calificación<select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} de 5</option>`).join("")}</select></label>${area("Tu experiencia", "comment", "", 'required minlength="1" maxlength="1000"')}<button class="btn" type="submit">Enviar reseña</button></form>`,
  );
  bindForm("#review", async (d) => {
    if (!d.comment.trim()) throw new Error("Escribe un comentario.");
    await api("commerce/reviews", "POST", {
      productId: id,
      rating: Number(d.rating),
      comment: d.comment.trim(),
    });
    $("#modal").close();
    toast("Reseña guardada. Gracias por compartir tu experiencia.");
  });
}
export async function profile() {
  state.user = (await api("users/me")).user;
  const u = state.user;
  return `<div class="page-head"><h1>Mi cuenta</h1></div><div class="split"><section class="panel"><h2>Perfil</h2><form id="profile">${field("Nombre", "name", u.name, 'required minlength="2"')}<p>${esc(u.email)} · ${esc(u.role)}</p><button class="btn" type="submit">Guardar nombre</button><div class="error" role="alert"></div></form></section>
  <section class="panel"><h2>Direcciones</h2>${(u.addresses || []).map((a, i) => `<div class="address"><strong>${esc(a.label)}</strong><p>${esc(a.address)} · ${esc(a.city)}</p>${button("Editar", "address", i, "text-btn")} ${button("Eliminar", "del-address", i, "text-btn")}</div>`).join("") || "<p>Aún no tienes direcciones guardadas.</p>"}${button("Agregar dirección", "address")}</section></div><p>${button("Cerrar sesión", "logout", "", "text-btn")}</p>`;
}
export function bindProfile(refresh) {
  bindForm("#profile", async (d) => {
    state.user = (await api("users/me", "PATCH", { name: d.name.trim() })).user;
    toast("Nombre actualizado.");
    await refresh();
  });
}
export function address(action, id, refresh) {
  const addresses = [...state.user.addresses];
  const item = addresses[id] || {};
  const save = async () => {
    state.user = (await api("users/me", "PATCH", { addresses })).user;
    await refresh();
  };
  if (action === "del-address")
    return confirmAction(
      "Eliminar dirección",
      "Se quitará esta dirección de tu perfil.",
      "Eliminar",
      async () => {
        addresses.splice(Number(id), 1);
        await save();
      },
    );
  modal(
    id === "" ? "Agregar dirección" : "Editar dirección",
    `<form id="address">${field("Etiqueta", "label", item.label, 'required placeholder="Ej. Casa"')}${field("Ciudad", "city", item.city, "required")}${field("Dirección", "address", item.address, "required")}<button type="submit" class="btn">Guardar dirección</button></form>`,
  );
  bindForm("#address", async (d) => {
    if (id === "") addresses.push(d);
    else addresses[id] = d;
    await save();
    $("#modal").close();
  });
}
