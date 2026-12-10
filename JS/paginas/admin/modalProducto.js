import { escapar } from "../../formato.js";
import { conCarga, avisar } from "../../ui.js";
import { guardarProductoEnApi } from "./apiAdmin.js";
import {
  mapaColores,
  TALLAS_POR_TIPO,
  normalizar,
  resolverRutaImagen,
} from "./utilidades.js";

export function crearControladorModal({ obtenerEstado, alGuardar }) {
  const formulario = document.getElementById("formulario-producto");
  const btnGuardar = document.getElementById("btn-guardar-producto");
  const categoria = document.querySelector("#categoria");
  const tallaContenedor = document.querySelector("#talla");
  const colorContenedor = document.querySelector("#color");
  const contenedorVariantes = document.getElementById("contenedor-variantes");
  const inputImagen = document.getElementById("imagen");
  const dropzone = document.getElementById("dropzone-imagen");
  const selectImagenExistente = document.getElementById("imagen-existente");

  let productoIdEnEdicion = null;
  let archivoImagenSeleccionado = null;
  let previewObjectUrl = null;

  const obtenerTallasSeleccionadas = () =>
    Array.from(document.querySelectorAll("#talla .chip-talla.activo")).map(
      (btn) => ({ id: Number(btn.dataset.tallaId), nombre: btn.dataset.talla }),
    );

  const obtenerColoresSeleccionados = () =>
    Array.from(document.querySelectorAll("#color .color-swatch.activo")).map(
      (btn) => ({ id: Number(btn.dataset.colorId), nombre: btn.dataset.color }),
    );

  const limpiarSeleccionColores = () => {
    document
      .querySelectorAll("#color .color-swatch.activo")
      .forEach((btn) => btn.classList.remove("activo"));
  };

  function mostrarPreviewImagen(src) {
    const preview = document.getElementById("preview-imagen");
    const placeholder = document.getElementById("dropzone-placeholder");
    if (!preview || !placeholder) return;

    if (previewObjectUrl && previewObjectUrl !== src) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }

    if (src) {
      preview.src = src.startsWith("blob:") ? src : resolverRutaImagen(src);
      preview.classList.remove("d-none");
      placeholder.classList.add("d-none");
    } else {
      preview.removeAttribute("src");
      preview.classList.add("d-none");
      placeholder.classList.remove("d-none");
    }
  }

  function seleccionarArchivoImagen(archivo) {
    if (!archivo || !archivo.type.startsWith("image/")) {
      avisar("Selecciona un archivo de imagen válido (PNG, JPG, WEBP).", "error");
      return;
    }
    archivoImagenSeleccionado = archivo;
    if (selectImagenExistente) selectImagenExistente.value = "";
    previewObjectUrl = URL.createObjectURL(archivo);
    mostrarPreviewImagen(previewObjectUrl);
  }

  function tallasParaCategoriaSeleccionada() {
    if (!categoria || !categoria.value) return [];
    const { categorias, tallas } = obtenerEstado();
    const catObj = categorias.find(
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
      const filtradas = tallas.filter((t) =>
        sugeridas.includes(t.nombre.toUpperCase()),
      );
      if (filtradas.length > 0) return filtradas;
    }
    return tallas;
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
        valoresPrevios[`${input.dataset.colorId}__${input.dataset.tallaId}`] =
          input.value;
      });

    let html = "";
    coloresArray.forEach((color) => {
      tallasArray.forEach((talla) => {
        const clave = `${color.id}__${talla.id}`;
        const valor = valoresPrevios[clave] ?? "0";
        html += `
          <div class="d-flex justify-content-between align-items-center bg-secondary p-2 rounded mb-2">
            <label class="mb-0 text-white text-capitalize" style="color: #ffffff !important;">${escapar(color.nombre)} - Talla ${escapar(talla.nombre)}</label>
            <input type="number" min="0" class="form-control form-control-sm input-stock-variante"
                   style="width: 100px;"
                   data-color-id="${color.id}"
                   data-talla-id="${talla.id}"
                   value="${valor}" required>
          </div>`;
      });
    });

    contenedorVariantes.innerHTML = html;
  }

  function mostrarTallas(tallasIdsSeleccionar = null) {
    if (!categoria || !tallaContenedor) return;
    const { tallas } = obtenerEstado();

    const idsPrevios = Array.isArray(tallasIdsSeleccionar)
      ? tallasIdsSeleccionar.map(Number)
      : obtenerTallasSeleccionadas().map((t) => t.id);

    let opciones = tallasParaCategoriaSeleccionada();
    if (Array.isArray(tallasIdsSeleccionar) && tallasIdsSeleccionar.length > 0) {
      const extras = tallas.filter(
        (t) => idsPrevios.includes(t.id) && !opciones.some((o) => o.id === t.id),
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

  function poblarSelectores({ categorias, colores, imagenes }) {
    if (categoria) {
      const previo = categoria.value;
      categoria.innerHTML =
        '<option value="" selected disabled>Seleccionar</option>' +
        categorias
          .map(
            (c) =>
              `<option value="${c.idCategoriaPrenda}">${escapar(c.nombre)}</option>`,
          )
          .join("");
      if (
        previo &&
        categorias.some((c) => String(c.idCategoriaPrenda) === previo)
      ) {
        categoria.value = previo;
      }
    }

    if (colorContenedor && colores.length > 0) {
      const previos = obtenerColoresSeleccionados().map((c) => String(c.id));
      colorContenedor.innerHTML = colores
        .map((c) => {
          const norm = normalizar(c.nombre);
          const bg = mapaColores[norm] || "#adb5bd";
          const esClaro =
            norm === "blanco" || norm === "amarillo" || norm === "beige";
          const activo = previos.includes(String(c.id)) ? " activo" : "";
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

    if (selectImagenExistente) {
      selectImagenExistente.innerHTML =
        '<option value="">O reutilizar una imagen ya guardada...</option>' +
        imagenes
          .map(
            (img) =>
              `<option value="${img.id}" data-url="${escapar(img.imagenUrl)}">#${img.id} — ${escapar(img.imagenUrl)}</option>`,
          )
          .join("");
    }
  }

  function abrirCrear() {
    productoIdEnEdicion = null;
    archivoImagenSeleccionado = null;

    formulario?.reset();
    if (categoria) categoria.selectedIndex = 0;
    if (inputImagen) inputImagen.value = "";
    if (selectImagenExistente) selectImagenExistente.value = "";
    limpiarSeleccionColores();
    if (contenedorVariantes) contenedorVariantes.innerHTML = "";
    mostrarTallas([]);
    mostrarPreviewImagen(null);

    if (btnGuardar) btnGuardar.textContent = "Guardar producto";
    const titulo = document.getElementById("modalProductoTitulo");
    if (titulo) titulo.textContent = "Nuevo producto";

    const modalEl = document.getElementById("modalProducto");
    if (modalEl && typeof bootstrap !== "undefined") {
      bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  function abrirEditar(producto) {
    if (!producto) return;
    productoIdEnEdicion = producto.id;
    archivoImagenSeleccionado = null;
    if (inputImagen) inputImagen.value = "";
    if (contenedorVariantes) contenedorVariantes.innerHTML = "";

    document.getElementById("nombre").value = producto.nombre;
    document.getElementById("precio").value = producto.precio;
    if (categoria) categoria.value = String(producto.idCategoria || "");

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

    if (selectImagenExistente) {
      selectImagenExistente.value = producto.imagenProductoId
        ? String(producto.imagenProductoId)
        : "";
    }
    mostrarPreviewImagen(producto.imagen || null);

    if (btnGuardar) btnGuardar.textContent = "Actualizar producto";
    const titulo = document.getElementById("modalProductoTitulo");
    if (titulo) titulo.textContent = "Editar producto";

    const modalEl = document.getElementById("modalProducto");
    if (modalEl && typeof bootstrap !== "undefined") {
      bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  async function manejarSubmit(e) {
    e.preventDefault();

    const nombre = document.getElementById("nombre").value.trim();
    const precio = parseFloat(document.getElementById("precio").value);
    const idCategoria = Number(categoria?.value);
    const coloresSeleccionados = obtenerColoresSeleccionados();
    const tallasSeleccionadas = obtenerTallasSeleccionadas();

    const variantesSeleccionadas = [];
    document.querySelectorAll(".input-stock-variante").forEach((input) => {
      const stock = parseInt(input.value, 10) || 0;
      if (stock > 0) {
        variantesSeleccionadas.push({
          colorId: Number(input.dataset.colorId),
          tallaId: Number(input.dataset.tallaId),
          stock,
        });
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

    const { productos } = obtenerEstado();
    const productoActual =
      productoIdEnEdicion !== null
        ? productos.find((p) => p.id === productoIdEnEdicion)
        : null;
    const idImagenExistente = Number(selectImagenExistente?.value) || null;

    if (!archivoImagenSeleccionado && !idImagenExistente && !productoActual?.imagenProductoId) {
      avisar("Debes subir una imagen o elegir una ya guardada.", "error");
      return;
    }

    try {
      await conCarga(
        btnGuardar,
        productoActual ? "Actualizando..." : "Guardando...",
        () =>
          guardarProductoEnApi({
            productoActual,
            productos,
            nombre,
            precio,
            idCategoria,
            variantesSeleccionadas,
            archivo: archivoImagenSeleccionado,
            idImagenExistente,
          }),
      );

      const modalEl = document.getElementById("modalProducto");
      if (modalEl && typeof bootstrap !== "undefined") {
        bootstrap.Modal.getOrCreateInstance(modalEl).hide();
      }

      const eraEdicion = Boolean(productoActual);
      productoIdEnEdicion = null;
      avisar(
        eraEdicion
          ? "Producto actualizado correctamente."
          : "Producto creado correctamente.",
      );
      await alGuardar();
    } catch (error) {
      console.error("Error guardando producto:", error);
      avisar(error.message || "No se pudo guardar el producto.", "error");
    }
  }

  // Eventos internos del modal
  categoria?.addEventListener("change", () => mostrarTallas());

  tallaContenedor?.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip-talla");
    if (!chip) return;
    chip.classList.toggle("activo");
    actualizarInputsDeStock();
  });

  colorContenedor?.addEventListener("click", (e) => {
    const swatch = e.target.closest(".color-swatch");
    if (!swatch) return;
    swatch.classList.toggle("activo");
    actualizarInputsDeStock();
  });

  inputImagen?.addEventListener("change", () => {
    const archivo = inputImagen.files?.[0];
    if (archivo) seleccionarArchivoImagen(archivo);
  });

  if (dropzone && inputImagen) {
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("dragover");
    });
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      const archivo = e.dataTransfer?.files?.[0];
      if (!archivo) return;
      const dt = new DataTransfer();
      dt.items.add(archivo);
      inputImagen.files = dt.files;
      seleccionarArchivoImagen(archivo);
    });
  }

  selectImagenExistente?.addEventListener("change", () => {
    const url = selectImagenExistente.selectedOptions[0]?.dataset?.url || "";
    if (url) {
      archivoImagenSeleccionado = null;
      if (inputImagen) inputImagen.value = "";
      mostrarPreviewImagen(url);
    }
  });

  formulario?.addEventListener("submit", manejarSubmit);

  return { poblarSelectores, abrirCrear, abrirEditar };
}
