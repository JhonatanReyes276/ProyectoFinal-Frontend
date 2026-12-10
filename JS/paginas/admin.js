import { exigirRol, conCarga, avisar } from "../ui.js";
import { cargarDatosInventario, eliminarProductoEnApi } from "./admin/apiAdmin.js";
import {
  renderizarTabla,
  mostrarEstadoTabla,
  poblarFiltrosSuperiores,
  inicializarFiltros,
  mostrarModalVariantes,
} from "./admin/tablaAdmin.js";
import { crearControladorModal } from "./admin/modalProducto.js";

const estado = {
  productos: [],
  categorias: [],
  colores: [],
  tallas: [],
  imagenes: [],
};

let productoIdAEliminar = null;
const btnConfirmarEliminar = document.getElementById("btn-confirmar-eliminar");

const modalProducto = crearControladorModal({
  obtenerEstado: () => estado,
  alGuardar: cargarInventario,
});

async function cargarInventario() {
  mostrarEstadoTabla("Cargando inventario...");

  try {
    const datos = await cargarDatosInventario();
    Object.assign(estado, datos);

    poblarFiltrosSuperiores(estado);
    modalProducto.poblarSelectores(estado);
    renderizarTabla(estado.productos);
  } catch (error) {
    console.error("Error cargando inventario:", error);
    mostrarEstadoTabla(
      error.message || "No se pudo cargar el inventario.",
      "text-danger",
    );
    avisar(error.message || "Error al cargar el inventario.", "error");
  }
}

function abrirModalEliminar(id) {
  const producto = estado.productos.find((p) => p.id === id);
  if (!producto) return;

  productoIdAEliminar = id;
  const nombreEl = document.getElementById("eliminar-nombre");
  if (nombreEl) nombreEl.textContent = producto.nombre;

  const modalEl = document.getElementById("modalEliminar");
  if (modalEl && typeof bootstrap !== "undefined") {
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
  }
}

async function confirmarEliminar() {
  if (productoIdAEliminar === null) return;
  const producto = estado.productos.find((p) => p.id === productoIdAEliminar);
  if (!producto) return;

  try {
    await conCarga(btnConfirmarEliminar, "Eliminando...", () =>
      eliminarProductoEnApi(producto, estado.productos),
    );

    productoIdAEliminar = null;
    const modalEl = document.getElementById("modalEliminar");
    if (modalEl && typeof bootstrap !== "undefined") {
      bootstrap.Modal.getOrCreateInstance(modalEl).hide();
    }

    avisar("Producto eliminado correctamente.");
    await cargarInventario();
  } catch (error) {
    console.error("Error eliminando producto:", error);
    avisar(error.message || "No se pudo eliminar el producto.", "error");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  if (!exigirRol("ADMIN")) return;
  inicializarFiltros();
  cargarInventario();
});

Object.assign(window, {
  abrirModalCrear: () => modalProducto.abrirCrear(),
  editarProducto: (id) =>
    modalProducto.abrirEditar(estado.productos.find((p) => p.id === id)),
  verVariantes: (id) =>
    mostrarModalVariantes(estado.productos.find((p) => p.id === id)),
  abrirModalEliminar,
  confirmarEliminar,
});
