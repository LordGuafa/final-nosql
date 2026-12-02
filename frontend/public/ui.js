export const $ = (selector) => document.querySelector(selector);
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
export const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value);
export const date = (value) =>
  new Intl.DateTimeFormat("es-CO", { dateStyle: "long" }).format(
    new Date(value),
  );
const paths = {
  bag: "M2 3h3l3 12h11l3-9H6M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  user: "M19 21a7 7 0 0 0-14 0M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  search: "m20 20-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  filter: "M3 7h9m4 0h5M3 17h3m4 0h11M12 4v6M7 14v6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  box: "m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  check: "m4 12 5 5L20 6",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15",
  star: "m12 3 2.8 5.6 6.2.9-4.5 4.4 1.1 6.1-5.6-2.9-5.6 2.9 1.1-6.1L3 9.5l6.2-.9Z",
};
export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export const state = {
  token: sessionStorage.getItem("forma-token") || "",
  user: null,
  cart: { items: [] },
  categories: [],
  products: new Map(),
};
export function logout() {
  state.token = "";
  state.user = null;
  state.cart = { items: [] };
  sessionStorage.removeItem("forma-token");
  window.dispatchEvent(new Event("identity"));
}
export async function api(path, method = "GET", body, headers = {}) {
  let response;
  try {
    response = await fetch("/api/" + path, {
      method,
      headers: {
        ...(state.token && { Authorization: "Bearer " + state.token }),
        ...(body && { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("No hay conexión con la tienda. Intenta de nuevo.");
  }
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && state.token) logout();
    const code = data?.error?.code;
    const friendly = {
      INVALID_TOKEN: "Tu sesión venció. Vuelve a ingresar.",
      DEPENDENCY_UNAVAILABLE:
        "El servicio está iniciando o no está disponible. Intenta de nuevo.",
      PURCHASE_REQUIRED:
        "Para reseñar este artículo necesitas un pedido vigente.",
      ORDER_FAILED:
        response.status === 409
          ? "El inventario cambió. Revisa las cantidades de tu carrito."
          : "No pudimos confirmar la compra. Revisa tus pedidos antes de reintentar.",
    };
    const message =
      friendly[code] ||
      (code === "VALIDATION_ERROR"
        ? response.status === 409
          ? "Ya existe un registro con esos datos."
          : "Revisa los datos ingresados."
        : data?.error?.message);
    throw new Error(message || "La tienda no pudo completar la operación.");
  }
  return data;
}
export const category = (id) =>
  state.categories.find((c) => c._id === id)?.name || "Sin categoría";
export function productImage(product, index = 0) {
  const src = product.images?.[index];
  if (!src || !/^(https?:\/\/|\/assets\/[\w.-]+$)/i.test(src))
    return `<span class="placeholder">${icon("box")}</span>`;
  return `<img class="product-img" src="${esc(src)}" alt="${esc(product.name)}" loading="lazy">`;
}
document.addEventListener(
  "error",
  (event) => {
    if (event.target.matches?.(".product-img"))
      event.target.outerHTML = `<span class="placeholder" aria-label="Imagen no disponible">${icon("box")}</span>`;
  },
  true,
);
export async function products(query = new URLSearchParams()) {
  const all = [];
  let page = 1;
  let result;
  do {
    const params = new URLSearchParams(query);
    params.set("page", page++);
    params.set("limit", 100);
    result = await api("catalog/products?" + params);
    all.push(...result.items);
  } while (result.items.length && all.length < result.total);
  all.forEach((p) => state.products.set(p._id, p));
  return all;
}
export function toast(message) {
  $("#toast").textContent = message;
  $("#toast").classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("#toast").classList.remove("visible"), 4200);
}
export function modal(title, html) {
  $("#dialog-content").innerHTML =
    `<div class="dialog-head"><h2 id="modal-title">${esc(title)}</h2><button class="round" data-close aria-label="Cerrar">${icon("close")}</button></div>${html}<div class="error" role="alert" id="dialog-error"></div>`;
  if (!$("#modal").open) $("#modal").showModal();
  $("[data-close]").onclick = () => $("#modal").close();
}
export const field = (label, name, value = "", attrs = "") =>
  `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
export const area = (label, name, value = "", attrs = "") =>
  `<label>${label}<textarea name="${name}" ${attrs}>${esc(value)}</textarea></label>`;
export function bindForm(selector, handler) {
  const form = $(selector);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = event.submitter || form.querySelector("[type=submit]");
    if (button?.disabled) return;
    const error = form.querySelector(".error") || $("#dialog-error");
    if (error) error.textContent = "";
    const data = Object.fromEntries(new FormData(form));
    if (button) button.disabled = true;
    try {
      await handler(data, form);
    } catch (err) {
      if (error?.isConnected) error.textContent = err.message;
      else toast(err.message);
    } finally {
      if (button) button.disabled = false;
    }
  };
}
export const blank = (
  title,
  text,
  link = "#tienda",
  action = "Explorar la tienda",
) =>
  `<div class="empty">${icon("box")}<h2>${esc(title)}</h2><p>${esc(text)}</p><a class="btn" href="${link}">${action}</a></div>`;
export const total = (items) =>
  items.reduce((sum, item) => sum + item.price * item.quantity, 0);
export const button = (label, action, id = "", style = "secondary") =>
  `<button class="${style}" data-action="${action}" data-id="${esc(id)}">${label}</button>`;
export function confirmAction(title, message, label, action) {
  modal(
    title,
    `<p>${esc(message)}</p><form id="confirm"><button class="btn" type="submit">${esc(label)}</button></form>`,
  );
  bindForm("#confirm", async () => {
    await action();
    $("#modal").close();
  });
}
