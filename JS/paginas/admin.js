import { pedir } from "../api.js";
import { formatoPrecio, escapar } from "../formato.js";
import { exigirRol, conCarga, avisar } from "../ui.js";

const mapaColores = {
  blanco: "#f8f9fa",
  negro: "#212529",
  naranja: "#fd7e14",
  gris: "#6c757d",
  azul: "#0d6efd",
  verde: "#198754",
  rojo: "#dc3545",
  cafe: "#795548",
  amarillo: "#ffc107",
  morado: "#6f42c1",
  rosado: "#d63384",
  beige: "#d6c6b2",
};

const TALLAS_POR_TIPO = {
  camiseta: ["XS", "S", "M", "L", "XL", "XXL"],
  medias: ["23-26", "27-30", "31-34", "35-37", "38-40", "41-43", "44-46"],
  gorra: ["S", "M", "L", "UNICA"],
};

const IMAGEN_GENERICA =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23dee2e6'/%3E%3Cpath d='M30 68l14-18 10 12 8-10 14 16H30z' fill='%23adb5bd'/%3E%3Ccircle cx='38' cy='38' r='6' fill='%23adb5bd'/%3E%3C/svg%3E";

const quitarTildes = (str) =>
  String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const normalizar = (texto) => quitarTildes(texto).trim().toLowerCase();

function resolverRutaImagen(imagen, prefijo = "../../") {
  if (!imagen) return IMAGEN_GENERICA;
  if (
    imagen.startsWith("data:") ||
    imagen.startsWith("http://") ||
    imagen.startsWith("https://") ||
    imagen.startsWith("/")
  ) {
    return imagen;
  }
  return `${prefijo}${imagen}`;
}

// Estado cargado desde la API
let productos = [];
let categoriasCatalogo = [];
let coloresCatalogo = [];
let tallasCatalogo = [];
let imagenesCatalogo = [];

let productoIdEnEdicion = null;
let productoIdAEliminar = null;

// Referencias DOM
const tablaBody = document.getElementById("cuerpo-tabla");
const buscador = document.querySelector("#buscador");
const selectTalla = document.querySelector("#filtroTalla");
const selectColor = document.querySelector("#filtroColor");
const btnLimpiarFiltros = document.querySelector("#btn-limpiar-filtros");

const formularioProducto = document.getElementById("formulario-producto");
const btnGuardarProducto = document.getElementById("btn-guardar-producto");
const btnConfirmarEliminar = document.getElementById("btn-confirmar-eliminar");
const categoria = document.querySelector("#categoria");
const tallaContenedor = document.querySelector("#talla");
const colorContenedor = document.querySelector("#color");
const contenedorVariantes = document.getElementById("contenedor-variantes");
const inputImagenUrl = document.getElementById("imagen-url");
const selectImagenExistente = document.getElementById("imagen-existente");

// ---------- Carga desde la API ----------

async function cargarInventario() {
  if (tablaBody) {
    tablaBody.innerHTML = `
      <tr>
        <td colspan="8" class="text-center py-4 text-secondary">
          Cargando inventario...
        </td>
      </tr>`;
  }

  try {
    const [
      listaProductos,
      listaVariantes,
      listaCategorias,
      listaColores,
      listaTallas,
      listaImagenes,
    ] = await Promise.all([
      pedir("/api/productos"),
      pedir("/api/productos-variantes"),
      pedir("/api/categorias-prenda"),
      pedir("/api/colores"),
      pedir("/api/tallas"),
      pedir("/api/imagenes-producto"),
    ]);

    categoriasCatalogo = listaCategorias || [];
    coloresCatalogo = listaColores || [];
    tallasCatalogo = listaTallas || [];
    imagenesCatalogo = listaImagenes || [];

    const mapaCategorias = new Map(
      categoriasCatalogo.map((c) => [c.idCategoriaPrenda, c.nombre]),
    );

    const variantesPorProducto = new Map();
    (listaVariantes || []).forEach((v) => {
      if (!variantesPorProducto.has(v.productoId)) {
        variantesPorProducto.set(v.productoId, []);
      }
      variantesPorProducto.get(v.productoId).push(v);
    });

    productos = (listaProductos || []).map((p) => {
      const vars = variantesPorProducto.get(p.idProducto) || [];
      const tallasUnicas = [...new Set(vars.map((v) => v.tallaNombre))];
      const coloresUnicos = [...new Set(vars.map((v) => v.colorNombre))];
      const stockTotal = vars.reduce((acc, v) => acc + (v.stock || 0), 0);
      const primeraConImagen = vars.find((v) => v.imagenUrl);

      return {
        id: p.idProducto,
        nombre: p.nombre,
        precio: Number(p.precio),
        idCategoria: p.idCategoria,
        categoriaNombre: mapaCategorias.get(p.idCategoria) || "",
        stock: stockTotal,
        tallas: tallasUnicas,
        colores: coloresUnicos,
        imagen: primeraConImagen?.imagenUrl || null,
        imagenProductoId: primeraConImagen?.imagenProductoId || null,
        variantes: vars,
      };
    });

    poblarSelectoresCatalogo();
    renderizarTabla(productos);
  } catch (error) {
    console.error("Error cargando inventario:", error);
    if (tablaBody) {
      tablaBody.innerHTML = `
        <tr>
          <td colspan="8" class="text-center py-4 text-danger">
            ${escapar(error.message || "No se pudo cargar el inventario.")}
          </td>
        </tr>`;
    }
    avisar(error.message || "Error al cargar el inventario.", "error");
  }
}

function poblarSelectoresCatalogo() {
  // Categorías en el modal
  if (categoria) {
    const valorPrevio = categoria.value;
    categoria.innerHTML =
      '<option value="" selected disabled>Seleccionar</option>' +
      categoriasCatalogo
        .map(
          (c) =>
            `<option value="${c.idCategoriaPrenda}">${escapar(c.nombre)}</option>`,
        )
        .join("");
    if (
      valorPrevio &&
      categoriasCatalogo.some((c) => String(c.idCategoriaPrenda) === valorPrevio)
    ) {
      categoria.value = valorPrevio;
    }
  }

  // Colores (swatches) en el modal
  if (colorContenedor && coloresCatalogo.length > 0) {
    const seleccionadosPrevios = obtenerColoresSeleccionados().map((c) =>
      String(c.id),
    );
    colorContenedor.innerHTML = coloresCatalogo
      .map((c) => {
        const norm = normalizar(c.nombre);
        const bg = mapaColores[norm] || "#adb5bd";
        const esClaro = norm === "blanco" || norm === "amarillo" || norm === "beige";
        const activo = seleccionadosPrevios.includes(String(c.id))
          ? " activo"
          : "";
        return `
          <button
            type="button"
            class="color-swatch${esClaro ? " color-swatch-light" : ""}${activo}"
            data-color-id="${c.id}"
            data-color="${escapar(c.nombre)}"
            title="${escapar(c.nombre)}"
            style="background-color: ${bg}"
          >
            <i class="bi bi-check-lg"></i>
          </button>`;
      })
      .join("");
  }

  // Filtro de tallas en la barra superior
  if (selectTalla && tallasCatalogo.length > 0) {
    const valorPrevio = selectTalla.value;
    selectTalla.innerHTML =
      '<option value="">Todas las tallas</option>' +
      tallasCatalogo
        .map(
          (t) =>
            `<option value="${escapar(t.nombre)}">${escapar(t.nombre)}</option>`,
        )
        .join("");
    selectTalla.value = valorPrevio;
  }

  // Filtro de colores en la barra superior
  if (selectColor && coloresCatalogo.length > 0) {
    const valorPrevio = selectColor.value;
    selectColor.innerHTML =
      '<option value="">Todos los colores</option>' +
      coloresCatalogo
        .map(
          (c) =>
            `<option value="${escapar(c.nombre.toLowerCase())}">${escapar(c.nombre)}</option>`,
        )
        .join("");
    selectColor.value = valorPrevio;
  }

  // Imágenes existentes en el modal
  if (selectImagenExistente) {
    selectImagenExistente.innerHTML =
      '<option value="">O selecciona una imagen ya guardada...</option>' +
      imagenesCatalogo
        .map(
          (img) =>
            `<option value="${img.id}" data-url="${escapar(img.imagenUrl)}">#${img.id} — ${escapar(img.imagenUrl)}</option>`,
        )
        .join("");
  }
}

// ---------- Renderizado de tabla ----------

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

function renderizarTabla(lista) {
  if (!tablaBody) return;
  tablaBody.innerHTML = "";

  if (!lista.length) {
    tablaBody.innerHTML = `
      <tr>
        <td colspan="8" class="text-center py-4 text-secondary">
          No hay productos registrados.
        </td>
      </tr>`;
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

function inicializarTooltips() {
  if (typeof bootstrap === "undefined") return;
  document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach((el) => {
    bootstrap.Tooltip.getInstance(el)?.dispose();
    new bootstrap.Tooltip(el, { sanitize: false });
  });
}

// ---------- Filtros y búsqueda ----------

let datosTabla = [];
let fuse = null;

function prepararFiltros() {
  const filas = document.querySelectorAll("#cuerpo-tabla tr[data-tallas]");

  datosTabla = Array.from(filas).map((fila, index) => {
    const celdas = fila.querySelectorAll("td");
    const arrayTallas = (fila.dataset.tallas || "")
      .split(",")
      .filter(Boolean)
      .map((t) => t.trim().toLowerCase());
    const arrayColores = (fila.dataset.colores || "")
      .split(",")
      .filter(Boolean)
      .map((c) => normalizar(c));

    return {
      indice: index,
      nombre: normalizar(celdas[1]?.textContent || ""),
      tallas: arrayTallas,
      colores: arrayColores,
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

function filtrarAdmin() {
  if (!buscador || !selectTalla || !selectColor) return;

  const filas = document.querySelectorAll("#cuerpo-tabla tr[data-tallas]");
  const texto = normalizar(buscador.value);
  const tallaBuscada = selectTalla.value.toLowerCase();
  const colorBuscado = normalizar(selectColor.value);

  let indicesValidosTexto = [];
  if (texto && fuse) {
    indicesValidosTexto = fuse.search(texto).map((r) => r.item.indice);
  }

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

if (buscador) buscador.addEventListener("input", filtrarAdmin);
if (selectTalla) selectTalla.addEventListener("change", filtrarAdmin);
if (selectColor) selectColor.addEventListener("change", filtrarAdmin);
if (btnLimpiarFiltros) {
  btnLimpiarFiltros.addEventListener("click", () => {
    if (buscador) buscador.value = "";
    if (selectTalla) selectTalla.value = "";
    if (selectColor) selectColor.value = "";
    filtrarAdmin();
  });
}

// ---------- Selectores del modal (tallas, colores, imagen, stock) ----------

function obtenerTallasSeleccionadas() {
  return Array.from(document.querySelectorAll("#talla .chip-talla.activo")).map(
    (btn) => ({
      id: Number(btn.dataset.tallaId),
      nombre: btn.dataset.talla,
    }),
  );
}

function obtenerColoresSeleccionados() {
  return Array.from(
    document.querySelectorAll("#color .color-swatch.activo"),
  ).map((btn) => ({
    id: Number(btn.dataset.colorId),
    nombre: btn.dataset.color,
  }));
}

function limpiarSeleccionColores() {
  document
    .querySelectorAll("#color .color-swatch.activo")
    .forEach((btn) => btn.classList.remove("activo"));
}

function mostrarPreviewImagen(src) {
  const preview = document.getElementById("preview-imagen");
  const placeholder = document.getElementById("dropzone-placeholder");
  if (!preview || !placeholder) return;

  if (src) {
    preview.src = resolverRutaImagen(src);
    preview.classList.remove("d-none");
    placeholder.classList.add("d-none");
  } else {
    preview.removeAttribute("src");
    preview.classList.add("d-none");
    placeholder.classList.remove("d-none");
  }
}

function tallasParaCategoriaSeleccionada() {
  if (!categoria || !categoria.value) return [];
  const catObj = categoriasCatalogo.find(
    (c) => String(c.idCategoriaPrenda) === String(categoria.value),
  );
  const nombreCat = normalizar(catObj?.nombre || "");

  let sugeridas = null;
  if (nombreCat.includes("camiseta") || nombreCat.includes("camisa")) {
    sugeridas = TALLAS_POR_TIPO.camiseta;
  } else if (nombreCat.includes("media")) {
    sugeridas = TALLAS_POR_TIPO.medias;
  } else if (nombreCat.includes("gorra")) {
    sugeridas = TALLAS_POR_TIPO.gorra;
  }

  if (sugeridas) {
    const filtradas = tallasCatalogo.filter((t) =>
      sugeridas.includes(t.nombre.toUpperCase()),
    );
    if (filtradas.length > 0) return filtradas;
  }

  return tallasCatalogo;
}

function mostrarTallas(tallasIdsSeleccionar = null) {
  if (!categoria || !tallaContenedor) return;

  const idsPrevios = Array.isArray(tallasIdsSeleccionar)
    ? tallasIdsSeleccionar.map(Number)
    : obtenerTallasSeleccionadas().map((t) => t.id);

  let opciones = tallasParaCategoriaSeleccionada();

  if (Array.isArray(tallasIdsSeleccionar) && tallasIdsSeleccionar.length > 0) {
    const extras = tallasCatalogo.filter(
      (t) =>
        idsPrevios.includes(t.id) && !opciones.some((op) => op.id === t.id),
    );
    opciones = [...opciones, ...extras];
  }

  if (opciones.length === 0) {
    tallaContenedor.innerHTML =
      '<span class="small text-secondary">Selecciona un tipo de prenda para ver las tallas.</span>';
    actualizarInputsDeStock();
    return;
  }

  tallaContenedor.innerHTML = opciones
    .map(
      (t) =>
        `<button type="button" class="chip-talla${idsPrevios.includes(t.id) ? " activo" : ""}" data-talla-id="${t.id}" data-talla="${escapar(t.nombre)}">${escapar(t.nombre)}</button>`,
    )
    .join("");

  actualizarInputsDeStock();
}

function actualizarInputsDeStock() {
  if (!contenedorVariantes) return;

  const coloresArray = obtenerColoresSeleccionados();
  const tallasArray = obtenerTallasSeleccionadas();

  if (coloresArray.length === 0 || tallasArray.length === 0) {
    contenedorVariantes.innerHTML =
      '<span style="color: #ffffff !important; font-size: 14px;">Selecciona tallas y colores para asignar el stock.</span>';
    return;
  }

  const valoresPrevios = {};
  contenedorVariantes
    .querySelectorAll(".input-stock-variante")
    .forEach((input) => {
      const clave = `${input.dataset.colorId}__${input.dataset.tallaId}`;
      valoresPrevios[clave] = input.value;
    });

  let htmlVariantes = "";
  coloresArray.forEach((color) => {
    tallasArray.forEach((talla) => {
      const clave = `${color.id}__${talla.id}`;
      const valorActual =
        valoresPrevios[clave] !== undefined ? valoresPrevios[clave] : "0";
      htmlVariantes += `
        <div class="d-flex justify-content-between align-items-center bg-secondary p-2 rounded mb-2">
          <label class="mb-0 text-white text-capitalize" style="color: #ffffff !important;">${escapar(color.nombre)} - Talla ${escapar(talla.nombre)}</label>
          <input type="number" min="0" class="form-control form-control-sm input-stock-variante"
                 style="width: 100px;"
                 data-color-id="${color.id}"
                 data-talla-id="${talla.id}"
                 data-color="${escapar(color.nombre)}"
                 data-talla="${escapar(talla.nombre)}"
                 value="${valorActual}" required>
        </div>
      `;
    });
  });

  contenedorVariantes.innerHTML = htmlVariantes;
}

if (categoria) {
  categoria.addEventListener("change", () => mostrarTallas());
}

if (tallaContenedor) {
  tallaContenedor.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip-talla");
    if (!chip) return;
    chip.classList.toggle("activo");
    actualizarInputsDeStock();
  });
}

if (colorContenedor) {
  colorContenedor.addEventListener("click", (e) => {
    const swatch = e.target.closest(".color-swatch");
    if (!swatch) return;
    swatch.classList.toggle("activo");
    actualizarInputsDeStock();
  });
}

if (inputImagenUrl) {
  inputImagenUrl.addEventListener("input", () => {
    const url = inputImagenUrl.value.trim();
    mostrarPreviewImagen(url || null);
    if (selectImagenExistente) selectImagenExistente.value = "";
  });
}

if (selectImagenExistente) {
  selectImagenExistente.addEventListener("change", () => {
    const opcion = selectImagenExistente.selectedOptions[0];
    const url = opcion?.dataset?.url || "";
    if (inputImagenUrl && url) {
      inputImagenUrl.value = url;
      mostrarPreviewImagen(url);
    }
  });
}

// ---------- CRUD contra la API ----------

async function resolverImagenParaProducto(imagenUrl, productoActual) {
  // 1. Si el usuario eligió una imagen del selector de existentes y coincide la URL
  const existentePorUrl = imagenesCatalogo.find(
    (img) => img.imagenUrl.trim() === imagenUrl,
  );
  if (existentePorUrl) {
    return existentePorUrl.id;
  }

  // 2. Si estamos editando un producto que ya tenía imagen y esa imagen NO la usa otro producto,
  //    actualizamos esa imagen con PUT /api/imagenes-producto/{id}
  if (productoActual?.imagenProductoId) {
    const usadaEnOtro = productos.some(
      (p) =>
        p.id !== productoActual.id &&
        p.variantes.some(
          (v) => v.imagenProductoId === productoActual.imagenProductoId,
        ),
    );
    if (!usadaEnOtro) {
      const actualizada = await pedir(
        `/api/imagenes-producto/${productoActual.imagenProductoId}`,
        {
          metodo: "PUT",
          cuerpo: { imagenUrl },
        },
      );
      return actualizada.id;
    }
  }

  // 3. Crear imagen nueva con POST /api/imagenes-producto
  const creada = await pedir("/api/imagenes-producto", {
    metodo: "POST",
    cuerpo: { imagenUrl },
  });
  return creada.id;
}

async function guardarProducto(e) {
  e.preventDefault();

  const nombre = document.getElementById("nombre").value.trim();
  const precio = parseFloat(document.getElementById("precio").value);
  const idCategoria = Number(categoria?.value);
  const imagenUrl = inputImagenUrl?.value.trim() || "";

  const coloresSeleccionados = obtenerColoresSeleccionados();
  const tallasSeleccionadas = obtenerTallasSeleccionadas();

  const variantesSeleccionadas = [];
  document.querySelectorAll(".input-stock-variante").forEach((input) => {
    const stock = parseInt(input.value, 10) || 0;
    const colorId = Number(input.dataset.colorId);
    const tallaId = Number(input.dataset.tallaId);
    if (stock > 0) {
      variantesSeleccionadas.push({ colorId, tallaId, stock });
    }
  });

  if (
    !nombre ||
    Number.isNaN(precio) ||
    precio <= 0 ||
    !idCategoria ||
    tallasSeleccionadas.length === 0 ||
    coloresSeleccionados.length === 0
  ) {
    avisar("Por favor, completa nombre, categoría, precio, tallas y colores.", "error");
    return;
  }

  if (variantesSeleccionadas.length === 0) {
    avisar("Debes asignar stock mayor a 0 en al menos una variante.", "error");
    return;
  }

  if (!imagenUrl) {
    avisar("Debes ingresar una URL o ruta de imagen (o elegir una existente).", "error");
    return;
  }

  if (imagenUrl.length > 500) {
    avisar("La URL de la imagen no puede superar 500 caracteres.", "error");
    return;
  }

  const esEdicion = productoIdEnEdicion !== null;
  const productoActual = esEdicion
    ? productos.find((p) => p.id === productoIdEnEdicion)
    : null;

  try {
    await conCarga(
      btnGuardarProducto,
      esEdicion ? "Actualizando..." : "Guardando...",
      async () => {
        const imagenProductoId = await resolverImagenParaProducto(
          imagenUrl,
          productoActual,
        );

        let productoId = productoIdEnEdicion;

        if (esEdicion) {
          await pedir(`/api/productos/${productoId}`, {
            metodo: "PUT",
            cuerpo: { nombre, precio, idCategoria },
          });

          const existentes = productoActual?.variantes || [];
          const mapaExistentes = new Map(
            existentes.map((v) => [`${v.colorId}__${v.tallaId}`, v]),
          );
          const clavesNuevas = new Set();

          for (const v of variantesSeleccionadas) {
            const clave = `${v.colorId}__${v.tallaId}`;
            clavesNuevas.add(clave);
            const previa = mapaExistentes.get(clave);

            const cuerpoVariante = {
              stock: v.stock,
              productoId,
              colorId: v.colorId,
              tallaId: v.tallaId,
              imagenProductoId,
            };

            if (previa) {
              await pedir(`/api/productos-variantes/${previa.id}`, {
                metodo: "PUT",
                cuerpo: cuerpoVariante,
              });
            } else {
              await pedir("/api/productos-variantes", {
                metodo: "POST",
                cuerpo: cuerpoVariante,
              });
            }
          }

          // Eliminar variantes que ya no aplican o quedaron con stock 0
          for (const previa of existentes) {
            const clave = `${previa.colorId}__${previa.tallaId}`;
            if (!clavesNuevas.has(clave)) {
              await pedir(`/api/productos-variantes/${previa.id}`, {
                metodo: "DELETE",
              });
            }
          }
        } else {
          const creado = await pedir("/api/productos", {
            metodo: "POST",
            cuerpo: { nombre, precio, idCategoria },
          });
          productoId = creado.idProducto;

          for (const v of variantesSeleccionadas) {
            await pedir("/api/productos-variantes", {
              metodo: "POST",
              cuerpo: {
                stock: v.stock,
                productoId,
                colorId: v.colorId,
                tallaId: v.tallaId,
                imagenProductoId,
              },
            });
          }
        }
      },
    );

    const modalProductoEl = document.getElementById("modalProducto");
    if (modalProductoEl && typeof bootstrap !== "undefined") {
      bootstrap.Modal.getOrCreateInstance(modalProductoEl).hide();
    }

    productoIdEnEdicion = null;
    avisar(
      esEdicion
        ? "Producto actualizado correctamente."
        : "Producto creado correctamente.",
    );
    await cargarInventario();
  } catch (error) {
    console.error("Error guardando producto:", error);
    avisar(error.message || "No se pudo guardar el producto.", "error");
  }
}

if (formularioProducto) {
  formularioProducto.addEventListener("submit", guardarProducto);
}

// ---------- Modales: crear, editar, ver variantes, eliminar ----------

function abrirModalCrear() {
  productoIdEnEdicion = null;

  if (formularioProducto) formularioProducto.reset();
  if (categoria) categoria.selectedIndex = 0;
  if (selectImagenExistente) selectImagenExistente.value = "";
  limpiarSeleccionColores();
  if (contenedorVariantes) contenedorVariantes.innerHTML = "";
  mostrarTallas([]);
  mostrarPreviewImagen(null);

  if (btnGuardarProducto) btnGuardarProducto.textContent = "Guardar producto";

  const tituloModal = document.getElementById("modalProductoTitulo");
  if (tituloModal) tituloModal.textContent = "Nuevo producto";

  const modalProductoEl = document.getElementById("modalProducto");
  if (modalProductoEl && typeof bootstrap !== "undefined") {
    bootstrap.Modal.getOrCreateInstance(modalProductoEl).show();
  }
}

function editarProducto(id) {
  const producto = productos.find((p) => p.id === id);
  if (!producto) return;

  productoIdEnEdicion = id;
  if (contenedorVariantes) contenedorVariantes.innerHTML = "";

  document.getElementById("nombre").value = producto.nombre;
  document.getElementById("precio").value = producto.precio;

  if (categoria) {
    categoria.value = String(producto.idCategoria || "");
  }

  const coloresIds = [...new Set(producto.variantes.map((v) => v.colorId))];
  const tallasIds = [...new Set(producto.variantes.map((v) => v.tallaId))];

  limpiarSeleccionColores();
  document.querySelectorAll("#color .color-swatch").forEach((btn) => {
    if (coloresIds.includes(Number(btn.dataset.colorId))) {
      btn.classList.add("activo");
    }
  });

  mostrarTallas(tallasIds);

  document.querySelectorAll(".input-stock-variante").forEach((input) => {
    const variante = producto.variantes.find(
      (v) =>
        v.colorId === Number(input.dataset.colorId) &&
        v.tallaId === Number(input.dataset.tallaId),
    );
    input.value = variante ? variante.stock : 0;
  });

  if (inputImagenUrl) inputImagenUrl.value = producto.imagen || "";
  if (selectImagenExistente) {
    selectImagenExistente.value = producto.imagenProductoId
      ? String(producto.imagenProductoId)
      : "";
  }
  mostrarPreviewImagen(producto.imagen || null);

  if (btnGuardarProducto) btnGuardarProducto.textContent = "Actualizar producto";

  const tituloModal = document.getElementById("modalProductoTitulo");
  if (tituloModal) tituloModal.textContent = "Editar producto";

  const modalProductoEl = document.getElementById("modalProducto");
  if (modalProductoEl && typeof bootstrap !== "undefined") {
    bootstrap.Modal.getOrCreateInstance(modalProductoEl).show();
  }
}

function verVariantes(id) {
  const producto = productos.find((p) => p.id === id);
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
          <tr>
            <th>Color</th>
            <th>Talla</th>
            <th>Cantidad</th>
          </tr>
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

  const modalVariantesEl = document.getElementById("modalVariantes");
  if (modalVariantesEl && typeof bootstrap !== "undefined") {
    bootstrap.Modal.getOrCreateInstance(modalVariantesEl).show();
  }
}

function abrirModalEliminar(id) {
  const producto = productos.find((p) => p.id === id);
  if (!producto) return;

  productoIdAEliminar = id;

  const nombreEl = document.getElementById("eliminar-nombre");
  if (nombreEl) nombreEl.textContent = producto.nombre;

  const modalEliminarEl = document.getElementById("modalEliminar");
  if (modalEliminarEl && typeof bootstrap !== "undefined") {
    bootstrap.Modal.getOrCreateInstance(modalEliminarEl).show();
  }
}

async function confirmarEliminar() {
  if (productoIdAEliminar === null) return;
  const producto = productos.find((p) => p.id === productoIdAEliminar);
  if (!producto) return;

  try {
    await conCarga(btnConfirmarEliminar, "Eliminando...", async () => {
      // 1. Eliminar variantes asociadas
      for (const v of producto.variantes) {
        await pedir(`/api/productos-variantes/${v.id}`, { metodo: "DELETE" });
      }

      // 2. Eliminar producto
      await pedir(`/api/productos/${producto.id}`, { metodo: "DELETE" });

      // 3. Si la imagen solo la usaba este producto, eliminarla también
      const imagenesDelProducto = [
        ...new Set(producto.variantes.map((v) => v.imagenProductoId).filter(Boolean)),
      ];
      for (const imgId of imagenesDelProducto) {
        const usadaEnOtro = productos.some(
          (p) =>
            p.id !== producto.id &&
            p.variantes.some((v) => v.imagenProductoId === imgId),
        );
        if (!usadaEnOtro) {
          await pedir(`/api/imagenes-producto/${imgId}`, {
            metodo: "DELETE",
          }).catch(() => {});
        }
      }
    });

    productoIdAEliminar = null;
    const modalEliminarEl = document.getElementById("modalEliminar");
    if (modalEliminarEl && typeof bootstrap !== "undefined") {
      bootstrap.Modal.getOrCreateInstance(modalEliminarEl).hide();
    }

    avisar("Producto eliminado correctamente.");
    await cargarInventario();
  } catch (error) {
    console.error("Error eliminando producto:", error);
    avisar(error.message || "No se pudo eliminar el producto.", "error");
  }
}

// ---------- Inicio ----------

document.addEventListener("DOMContentLoaded", () => {
  if (!exigirRol("ADMIN")) return;
  cargarInventario();
});

Object.assign(window, {
  abrirModalCrear,
  editarProducto,
  verVariantes,
  abrirModalEliminar,
  confirmarEliminar,
});
