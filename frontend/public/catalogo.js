import {
  $,
  api,
  state,
  products,
  category,
  esc,
  icon,
  money,
  productImage,
  modal,
  field,
  bindForm,
} from "./ui.js";

let query = new URLSearchParams();
const size = 8;
const href = (changes) => {
  const next = new URLSearchParams(query);
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return "#tienda" + (next.size ? "?" + next : "");
};
const card = (p) => `<article class="product-card">
  <a class="tile" href="#producto/${esc(p._id)}">${productImage(p)}</a>
  <div class="product-info"><small>${esc(category(p.categoryId))}</small><h3><a href="#producto/${esc(p._id)}">${esc(p.name)}</a></h3><strong>${money(p.price)}</strong>
  <button class="round add" data-action="add" data-id="${esc(p._id)}" aria-label="Agregar ${esc(p.name)} al carrito" ${p.stock < 1 ? "disabled" : ""}>${icon("plus")}</button></div></article>`;
const hero = `<section class="hero"><div class="hero-copy"><div class="eyebrow"><span class="dash"></span> Colección Forma</div><h1>Diseño para<br><em>tu día a día.</em></h1><p>Audio, iluminación y objetos pensados para acompañar tu rutina.</p><button class="btn light" data-action="explore">Explorar catálogo</button></div><div class="hero-image"><img src="/assets/portada.webp" alt="Audífonos marfil sobre un pedestal terracota iluminado por el sol" fetchpriority="high"></div></section>`;

async function catalogPage(remote, requested, sort, attribute) {
  if (!attribute && !sort) {
    remote.set("limit", size);
    remote.set("page", requested);
    let result = await api("catalog/products?" + remote);
    const pages = Math.max(1, Math.ceil(result.total / size));
    const page = Math.min(requested, pages);
    if (requested !== page && result.total) {
      remote.set("page", page);
      result = await api("catalog/products?" + remote);
    }
    return { items: result.items, found: result.total, pages, page };
  }
  const items = await products(remote);
  const results = items.filter(
    (p) =>
      !attribute ||
      Object.entries(p.attributes || {}).some(([k, v]) =>
        (k + " " + JSON.stringify(v))
          .toLocaleLowerCase("es")
          .includes(attribute),
      ),
  );
  if (sort === "low") results.sort((a, b) => a.price - b.price);
  if (sort === "high") results.sort((a, b) => b.price - a.price);
  if (sort === "name")
    results.sort((a, b) => a.name.localeCompare(b.name, "es"));
  const found = results.length;
  const pages = Math.max(1, Math.ceil(found / size));
  const page = Math.min(requested, pages);
  return { items: results.slice((page - 1) * size, page * size), found, pages, page };
}

export async function catalog(params) {
  query = params;
  const remote = new URLSearchParams();
  for (const key of ["q", "categoryId", "minPrice", "maxPrice"])
    if (params.has(key)) remote.set(key, params.get(key));
  const requested = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const sort = params.get("sort") || "";
  const attribute = (params.get("attribute") || "").toLocaleLowerCase("es");
  const [cats, { items, found, pages, page }] = await Promise.all([
    api("catalog/categories"), catalogPage(remote, requested, sort, attribute),
  ]);
  state.categories = cats.categories;
  const filters = ["minPrice", "maxPrice", "attribute"].filter((k) =>
    params.get(k),
  ).length;
  const chips = [
    [null, "Todo"],
    ...state.categories.map((c) => [c._id, c.name]),
  ];
  return `${params.size ? "" : hero}<section id="catalogo"><div class="catalog-title"><h2>Catálogo</h2><span class="count">${found} ${found === 1 ? "producto" : "productos"}</span>
  <form class="search" id="search">${icon("search")}<input name="q" type="search" aria-label="Buscar productos" placeholder="Buscar productos" value="${esc(params.get("q"))}"><button type="submit" class="sr">Buscar</button></form></div>
  <div class="catalog-bar"><div class="chips">${chips.map(([id, name]) => `<a class="chip ${params.get("categoryId") === id ? "selected" : ""}" href="${esc(href({ categoryId: id, page: null }))}">${id ? "" : icon("grid")}${esc(name)}</a>`).join("")}</div>
  <div class="sorts"><button class="secondary" data-action="filter">${icon("filter")}Filtros${filters ? " (" + filters + ")" : ""}</button>
  <select aria-label="Ordenar productos" id="sort">${[
    ["", "Más recientes"],
    ["low", "Menor precio"],
    ["high", "Mayor precio"],
    ["name", "Nombre A–Z"],
  ]
    .map(
      ([v, t]) =>
        `<option value="${v}" ${sort === v ? "selected" : ""}>${t}</option>`,
    )
    .join("")}</select></div></div>
  ${
    items.length
      ? `<div class="grid">${items
          .map(card)
          .join("")}</div>`
      : `<div class="empty"><h3>Sin productos para mostrar</h3><p>Prueba otra búsqueda o cambia los filtros.</p><a href="#tienda">Ver todo el catálogo</a></div>`
  }
  ${pages > 1 ? `<div class="pager">${page > 1 ? `<a class="secondary" href="${esc(href({ page: page - 1 }))}">Anterior</a>` : ""} Página ${page} de ${pages} ${page < pages ? `<a class="secondary" href="${esc(href({ page: page + 1 }))}">Siguiente</a>` : ""}</div>` : ""}</section>`;
}
export function bindCatalog() {
  $("#search").onsubmit = (e) => {
    e.preventDefault();
    location.hash = href({
      q: new FormData(e.target).get("q").trim(),
      page: null,
    });
  };
  $("#sort").onchange = (e) => {
    location.hash = href({ sort: e.target.value, page: null });
  };
}
export function filters() {
  modal(
    "Filtrar catálogo",
    `<form id="filters"><div class="two">${field("Precio mínimo (COP)", "minPrice", query.get("minPrice"), 'type="number" min="0" step="any"')}${field("Precio máximo (COP)", "maxPrice", query.get("maxPrice"), 'type="number" min="0" step="any"')}</div>${field("Atributo del producto", "attribute", query.get("attribute"), 'placeholder="Ej. marfil, aluminio o Bluetooth"')}<div class="actions"><button type="submit" class="btn">Aplicar filtros</button><button type="button" class="secondary" id="clear">Limpiar filtros</button></div></form>`,
  );
  bindForm("#filters", async (d) => {
    if (d.minPrice && d.maxPrice && Number(d.minPrice) > Number(d.maxPrice))
      throw new Error("El precio máximo debe ser mayor o igual al mínimo.");
    location.hash = href({ ...d, attribute: d.attribute.trim(), page: null });
    $("#modal").close();
  });
  $("#clear").onclick = () => {
    location.hash = href({
      minPrice: null,
      maxPrice: null,
      attribute: null,
      page: null,
    });
    $("#modal").close();
  };
}
export async function detail(id) {
  const [p, cats] = await Promise.all([
    api("catalog/products/" + encodeURIComponent(id)),
    api("catalog/categories"),
  ]);
  state.categories = cats.categories;
  state.products.set(id, p);
  return `<a href="#tienda" class="back">‹ Volver al catálogo</a><div class="detail"><div><div class="detail-photo" id="photo">${productImage(p)}</div>
  ${p.images?.length > 1 ? `<div class="thumbs">${p.images.map((_, i) => `<button data-action="photo" data-id="${i}" aria-label="Ver imagen ${i + 1}">${productImage(p, i)}</button>`).join("")}</div>` : ""}</div>
  <section><div class="eyebrow">${esc(category(p.categoryId))}</div><h1>${esc(p.name)}</h1><p class="price">${money(p.price)}</p><p>${esc(p.description)}</p><p class="stock">${p.stock ? esc(p.stock) + " unidades disponibles" : "Agotado"}</p>
  ${p.stock ? `<div class="actions"><label class="quantity">Cantidad<input type="number" id="qty" value="1" min="1" max="${p.stock}" required></label><button class="btn" data-action="add" data-id="${esc(id)}">${icon("bag")}Agregar al carrito</button></div>` : ""}
  ${
    Object.keys(p.attributes || {}).length
      ? `<h3>Detalles del producto</h3><dl>${Object.entries(p.attributes)
          .map(
            ([k, v]) =>
              `<div><dt>${esc(k)}</dt><dd>${esc(typeof v === "object" ? JSON.stringify(v) : v)}</dd></div>`,
          )
          .join("")}</dl>`
      : ""
  }
  ${p.rating?.total ? `<p>${icon("star")} ${esc(p.rating.average)} de 5 · ${esc(p.rating.total)} calificaciones</p>` : ""}</section></div>`;
}
