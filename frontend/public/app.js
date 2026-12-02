import {
  $,
  state,
  api,
  esc,
  icon,
  logout,
  toast,
  blank,
  productImage,
} from "./ui.js";
import { catalog, bindCatalog, detail, filters } from "./catalogo.js";
import {
  auth,
  add,
  bag,
  changeCart,
  checkout,
  orders,
  cancel,
  review,
  profile,
  bindProfile,
  address,
} from "./cliente.js";
import { admin, adminAction, bindReports } from "./admin.js";

const routes = {
  tienda: "Tienda",
  producto: "Producto",
  carrito: "Mi carrito",
  pedidos: "Mis pedidos",
  cuenta: "Mi cuenta",
  admin: "Administración",
};
function route() {
  const [url, search] = location.hash.slice(1).split("?");
  const [name, id] = (url || "tienda").split("/");
  return { name: name === "bolsa" ? "carrito" : name, id, params: new URLSearchParams(search) };
}
function navigation() {
  const { name } = route();
  const links = [
    ["tienda", "Tienda"],
    ["pedidos", "Mis pedidos"],
  ];
  if (state.user?.role === "administrador")
    links.push(["admin", "Administración"]);
  $("#nav").innerHTML = links
    .map(
      ([key, title]) =>
        `<a href="#${key}" ${key === name || (key === "tienda" && name === "producto") ? 'aria-current="page"' : ""}>${title}</a>`,
    )
    .join("");
  const count = state.cart.items.reduce((s, i) => s + i.quantity, 0);
  $("#account-nav").innerHTML =
    `<button class="account" data-action="account" aria-label="Mi cuenta">${icon("user")}<span>${esc(state.user?.name?.split(" ")[0] || "Mi cuenta")}</span></button><a class="bag-link" href="#carrito" aria-label="Mi carrito, ${count} artículos">${icon("bag")}<span>Carrito</span><b>${count}</b></a>`;
}
let version = 0;
async function render() {
  const current = ++version;
  const { name, id, params } = route();
  navigation();
  document.title = (routes[name] || "Página") + " · Forma";
  const main = $("#contenido");
  main.setAttribute("aria-busy", "true");
  try {
    let html;
    if (!routes[name])
      html = blank(
        "Página no encontrada",
        "Vuelve al catálogo para continuar.",
      );
    else if (
      ["carrito", "pedidos", "admin", "cuenta"].includes(name) &&
      !state.user
    ) {
      html = `<div class="empty auth-gate">${icon(name === "carrito" ? "bag" : "user")}<h1>${routes[name]}</h1><p>Inicia sesión para acceder a ${name === "admin" ? "la administración" : "tu espacio de compras"}.</p><button class="btn" data-action="login">Iniciar sesión</button></div>`;
    } else if (name === "admin" && state.user?.role !== "administrador")
      html = blank(
        "Acceso restringido",
        "Esta sección requiere una cuenta administradora.",
      );
    else if (name === "tienda") html = await catalog(params);
    else if (name === "producto") html = await detail(id);
    else if (name === "carrito") html = await bag();
    else if (name === "pedidos") html = await orders();
    else if (name === "cuenta") html = await profile();
    else if (name === "admin") html = await admin(id, params);
    if (current !== version) return;
    main.innerHTML = html;
    if ($("#search")) bindCatalog();
    if ($("#profile")) bindProfile(render);
    bindReports();
  } catch (e) {
    if (current !== version) return;
    main.innerHTML = `<div class="empty"><h2>No se pudo cargar esta vista</h2><p>${esc(e.message)}</p><button class="btn" data-action="retry">Reintentar</button> <a class="secondary" href="#tienda">Ir a la tienda</a></div>`;
  } finally {
    if (current === version) {
      main.removeAttribute("aria-busy");
      navigation();
    }
  }
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const { action, id } = el.dataset;
  try {
    if (action === "account") {
      if (state.user) location.hash = "cuenta";
      else auth(render);
      return;
    }
    if (action === "login") {
      auth(render);
      return;
    }
    if (action === "logout") {
      logout();
      location.hash = "tienda";
      return;
    }
    if (action === "retry") {
      await render();
      return;
    }
    if (action === "explore") {
      $("#catalogo").scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (action === "filter") {
      filters();
      return;
    }
    if (action === "photo") {
      $("#photo").innerHTML = productImage(
        state.products.get(route().id),
        Number(id),
      );
      return;
    }
    if (action === "add") {
      const qty = $("#qty");
      if (qty && !qty.reportValidity()) return;
      const amount = Number(qty?.value || 1);
      if (!state.user) {
        auth(async () => {
          await add(id, amount);
          await render();
        });
        return;
      }
      el.disabled = true;
      await add(id, amount);
      return;
    }
    if (["more", "less", "remove"].includes(action)) {
      el.disabled = true;
      await changeCart(action, id, render);
      return;
    }
    if (action === "checkout") {
      checkout();
      return;
    }
    if (action === "cancel") {
      cancel(id, render);
      return;
    }
    if (action === "review") {
      review(id);
      return;
    }
    if (["address", "del-address"].includes(action)) {
      address(action, id, render);
      return;
    }
    if (state.user?.role === "administrador") adminAction(action, id, render);
  } catch (err) {
    toast(err.message);
  } finally {
    if (el.disabled) el.disabled = false;
  }
});
window.addEventListener("identity", navigation);
window.addEventListener("hashchange", () => {
  $("#modal").close();
  render();
  window.scrollTo(0, 0);
  $("#contenido").focus({ preventScroll: true });
});
$(".skip").onclick = (e) => {
  e.preventDefault();
  $("#contenido").focus();
};
async function start() {
  navigation();
  if (state.token) {
    try {
      state.user = (await api("users/me")).user;
      state.cart = await api("commerce/cart");
    } catch (e) {
      toast(e.message);
    }
  }
  await render();
}
start();
