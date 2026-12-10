import { formatoPrecio, escapar } from "../../formato.js";
import { mapaColores, normalizar, resolverRutaImagen } from "./utilidades.js";

const tablaBody = document.getElementById("cuerpo-tabla");
const buscador = document.querySelector("#buscador");
const selectTalla = document.querySelector("#filtroTalla");
const selectColor = document.querySelector("#filtroColor");
const btnLimpiarFiltros = document.querySelector("#btn-limpiar-filtros");

let datosTabla = [];
let fuse = null;

function generarHTMLTooltip(variantes) {
  const agrupado = {};
  (variantes || []).forEach((v) => {
    if (!agrupado[v.colorNombre]) agrupado[v.colorNombre] = [];
    agrupado[v.colorNombre].push(`${escapar(v.tallaNombre)}: ${v.stock}`);
  });

  if (Object.keys(agrupado).length === 0) {
    return "<div class='text-start p-1'>Sin variantes registradas</div>";
  }

  let html = `<div class='text-start p-1'><strong class='border-bottom d-block mb-1 pb-1'>Stock por Variación:</strong>`;
  for (const [color, detalle] of Object.entries(agrupado)) {
    html += `<div><strong class='text-capitalize'>${escapar(color)}:</strong> ${detalle.join(" | ")}</div>`;
  }
  html += `</div>`;
  return html;
}

function inicializarTooltips() {
  if (typeof bootstrap === "undefined") return;
  document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach((el) => {
    bootstrap.Tooltip.getInstance(el)?.dispose();
    new bootstrap.Tooltip(el, { sanitize: false });
  });
}

export function mostrarEstadoTabla(mensaje, clase = "text-secondary") {
  if (!tablaBody) return;
  tablaBody.innerHTML = `
    <tr>
      <td colspan="8" class="text-center py-4 ${clase}">${escapar(mensaje)}</td>
    </tr>`;
}

export function poblarFiltrosSuperiores({ tallas, colores }) {
  if (selectTalla && tallas.length > 0) {
    const previo = selectTalla.value;
    selectTalla.innerHTML =
      '<option value="">Todas las tallas</option>' +
      tallas
        .map(
          (t) =>
            `<option value="${escapar(t.nombre)}">${escapar(t.nombre)}</option>`,
        )
        .join("");
    selectTalla.value = previo;
  }

  if (selectColor && colores.length > 0) {
    const previo = selectColor.value;
    selectColor.innerHTML =
      '<option value="">Todos los colores</option>' +
      colores
        .map(
          (c) =>
            `<option value="${escapar(c.nombre.toLowerCase())}">${escapar(c.nombre)}</option>`,
        )
        .join("");
    selectColor.value = previo;
  }
}

export function renderizarTabla(lista) {
  if (!tablaBody) return;
  tablaBody.innerHTML = "";

  if (!lista.length) {
    mostrarEstadoTabla("No hay productos registrados.");
    prepararFiltros();
    return;
  }

  lista.forEach((producto) => {
    const fila = document.createElement("tr");
    fila.dataset.tallas = (producto.tallas || []).join(",");
    fila.dataset.colores = (producto.colores || []).join(",");

    const coloresProd = producto.colores || [];
    const tallasProd = producto.tallas || [];
    const htmlPuntosColor = coloresProd
      .slice(0, 4)
      .map((color) => {
        const bg = mapaColores[normalizar(color)] || "#adb5bd";
        return `<span class="resumen-color-dot" style="background-color: ${bg};" title="${escapar(color)}"></span>`;
      })
      .join("");
    const htmlExtraColor =
      coloresProd.length > 4
        ? `<span class="resumen-color-extra">+${coloresProd.length - 4}</span>`
        : "";
    const textoResumen = `${tallasProd.length} ${tallasProd.length === 1 ? "talla" : "tallas"} · ${coloresProd.length} ${coloresProd.length === 1 ? "color" : "colores"}`;
    const rutaImg = resolverRutaImagen(producto.imagen);

    fila.innerHTML = `
      <th class="text-center align-middle">${producto.id}</th>
      <td class="text-center align-middle">
        <img src="${escapar(rutaImg)}" alt="${escapar(producto.nombre)}" class="img-thumbnail" style="width: 50px; height: 50px; object-fit: cover;">
      </td>
      <td class="align-middle fw-semibold">${escapar(producto.nombre)}</td>
      <td class="align-middle fw-bold" style="color: var(--tomato);">${formatoPrecio(producto.precio)}</td>
      <td class="align-middle">
        <span class="badge bg-secondary p-2"
              style="cursor: pointer;"
              data-bs-toggle="tooltip"
              data-bs-html="true"
              data-bs-title="${generarHTMLTooltip(producto.variantes).replace(/"/g, "&quot;")}">
          ${producto.stock} <i class="bi bi-info-circle ms-1"></i>
        </span>
      </td>
      <td class="align-middle">
        <div class="d-flex flex-column gap-1">
          <div class="d-flex align-items-center gap-1">${htmlPuntosColor}${htmlExtraColor}</div>
          <span class="resumen-conteo">${textoResumen}</span>
        </div>
      </td>
      <td class="align-middle text-center">
        <button type="button" class="btn btn-sm btn-glaucous" onclick="verVariantes(${producto.id})">
          <i class="bi bi-grid"></i> Detalle
        </button>
      </td>
      <td class="align-middle text-center">
        <div class="d-inline-flex gap-1">
          <button type="button" class="btn btn-sm btn-accion-tomato" onclick="editarProducto(${producto.id})" title="Editar">
            <i class="bi bi-pencil"></i>
          </button>
          <button type="button" class="btn btn-sm btn-accion-tomato btn-accion-eliminar" onclick="abrirModalEliminar(${producto.id})" title="Eliminar">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      </td>
    `;

    tablaBody.appendChild(fila);
  });

  inicializarTooltips();
  prepararFiltros();
}

export function prepararFiltros() {
  const filas = document.querySelectorAll("#cuerpo-tabla tr[data-tallas]");

  datosTabla = Array.from(filas).map((fila, index) => {
    const celdas = fila.querySelectorAll("td");
    return {
      indice: index,
      nombre: normalizar(celdas[1]?.textContent || ""),
      tallas: (fila.dataset.tallas || "")
        .split(",")
        .filter(Boolean)
        .map((t) => t.trim().toLowerCase()),
      colores: (fila.dataset.colores || "")
        .split(",")
        .filter(Boolean)
        .map((c) => normalizar(c)),
    };
  });

  fuse =
    typeof Fuse !== "undefined" && datosTabla.length > 0
      ? new Fuse(datosTabla, {
          keys: ["nombre"],
          threshold: 0.3,
          ignoreLocation: true,
        })
      : null;

  filtrarAdmin();
}

export function filtrarAdmin() {
  if (!buscador || !selectTalla || !selectColor) return;

  const filas = document.querySelectorAll("#cuerpo-tabla tr[data-tallas]");
  const texto = normalizar(buscador.value);
  const tallaBuscada = selectTalla.value.toLowerCase();
  const colorBuscado = normalizar(selectColor.value);

  const indicesValidosTexto =
    texto && fuse ? fuse.search(texto).map((r) => r.item.indice) : [];

  filas.forEach((fila, index) => {
    if (!datosTabla[index]) return;

    const cumpleTexto =
      texto === "" ||
      (fuse
        ? indicesValidosTexto.includes(index)
        : datosTabla[index].nombre.includes(texto));
    const cumpleTalla =
      tallaBuscada === "" || datosTabla[index].tallas.includes(tallaBuscada);
    const cumpleColor =
      colorBuscado === "" || datosTabla[index].colores.includes(colorBuscado);

    fila.hidden = !(cumpleTexto && cumpleTalla && cumpleColor);
  });
}

export function inicializarFiltros() {
  buscador?.addEventListener("input", filtrarAdmin);
  selectTalla?.addEventListener("change", filtrarAdmin);
  selectColor?.addEventListener("change", filtrarAdmin);
  btnLimpiarFiltros?.addEventListener("click", () => {
    if (buscador) buscador.value = "";
    if (selectTalla) selectTalla.value = "";
    if (selectColor) selectColor.value = "";
    filtrarAdmin();
  });
}

export function mostrarModalVariantes(producto) {
  if (!producto) return;
  const titulo = document.getElementById("modalVariantesTitulo");
  const contenido = document.getElementById("contenido-variantes");
  if (!contenido) return;

  if (titulo) titulo.textContent = `Variantes — ${producto.nombre}`;

  const htmlTallas = (producto.tallas || [])
    .map((t) => `<span class="badge bg-secondary me-1">${escapar(t)}</span>`)
    .join("");

  const htmlColores = (producto.colores || [])
    .map((c) => {
      const bg = mapaColores[normalizar(c)] || "#adb5bd";
      return `<span class="badge bg-dark text-light border border-secondary me-1 mb-1 text-capitalize d-inline-flex align-items-center gap-1">
        <span class="d-inline-block rounded-circle border" style="width: 12px; height: 12px; background-color: ${bg};"></span>
        ${escapar(c)}
      </span>`;
    })
    .join("");

  const variantes = producto.variantes || [];
  let htmlStock = "";
  if (variantes.length > 0) {
    const filas = variantes
      .map(
        (v) => `
          <tr>
            <td class="text-capitalize">${escapar(v.colorNombre)}</td>
            <td>${escapar(v.tallaNombre)}</td>
            <td class="fw-semibold">${v.stock}</td>
          </tr>`,
      )
      .join("");
    htmlStock = `
      <h6 class="mt-3 mb-2">Stock por variante</h6>
      <table class="table table-dark table-sm table-bordered mb-0">
        <thead>
          <tr><th>Color</th><th>Talla</th><th>Cantidad</th></tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>`;
  }

  contenido.innerHTML = `
    <div class="mb-2"><strong>Categoría:</strong> ${escapar(producto.categoriaNombre || "Sin categoría")}</div>
    <div class="mb-2"><strong>Tallas:</strong> ${htmlTallas || "Sin tallas"}</div>
    <div class="mb-2"><strong>Colores:</strong> ${htmlColores || "Sin colores"}</div>
    ${htmlStock}
  `;

  const modalEl = document.getElementById("modalVariantes");
  if (modalEl && typeof bootstrap !== "undefined") {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
}
