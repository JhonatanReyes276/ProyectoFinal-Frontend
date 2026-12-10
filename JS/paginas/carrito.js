import { pedir, ErrorApi } from '../api.js';
import { leerToken } from '../sesion.js';
import { formatoPrecio, escapar } from '../formato.js';
import { avisar } from '../ui.js';

document.addEventListener("DOMContentLoaded", function () {

  // CLAVE DE LOCALSTORAGE
  const CLAVE_STORAGE_CARRITO = "miPedido";

  // ELEMENTOS DEL DOM SEGÚN TU HTML
  const contenedorListaProductos = document.getElementById("lista-productos-carrito");
  const elementoCarritoVacio = document.getElementById("carrito-vacio");
  const cantidadProductos = document.getElementById("texto-cantidad-productos");

  const resumenSubtotal = document.getElementById("resumen-subtotal");
  const resumenEnvio = document.getElementById("resumen-envio");
  const resumenDescuento = document.getElementById("resumen-descuento");
  const resumenTotal = document.getElementById("resumen-total");
  const botonFinalizarPedido = document.getElementById("btn-finalizar-pedido");

  const inputCiudad = document.getElementById("envio-ciudad");
  const inputTelefono = document.getElementById("envio-telefono");
  const inputBarrio = document.getElementById("envio-barrio");
  const inputDireccion = document.getElementById("envio-direccion");

  let enviandoPedido = false;

  // Lee pedido desde el localStorage
  function obtenerPedidoGuardado() {
    try {
      return JSON.parse(localStorage.getItem(CLAVE_STORAGE_CARRITO)) || [];
    } catch (error) {
      console.error("Error al leer miPedido del localStorage:", error);
      return [];
    }
  }

  // Guarda cambios en el localStorage
  function guardarPedidoActualizado(pedido) {
    try {
      localStorage.setItem(CLAVE_STORAGE_CARRITO, JSON.stringify(pedido));
    } catch (error) {
      console.error("Error al guardar en el localStorage:", error);
    }
  }

  // Actualiza los valores del resumen del pedido
  function actualizarResumenPedido(pedido) {
    const subtotal = pedido.reduce(function (acumulador, item) {
      return acumulador + (Number(item.precio) * Number(item.cantidad));
    }, 0);

    const envio = subtotal > 0 ? 10000 : 0;
    const descuento = 0;
    const totalGeneral = subtotal + (subtotal > 0 ? envio : 0) - descuento;

    if (resumenSubtotal) resumenSubtotal.textContent = formatoPrecio(subtotal);
    if (resumenEnvio) resumenEnvio.textContent = subtotal > 0 ? formatoPrecio(envio) : formatoPrecio(0);
    if (resumenDescuento) resumenDescuento.textContent = `-${formatoPrecio(descuento)}`;
    if (resumenTotal) resumenTotal.textContent = formatoPrecio(totalGeneral);

    // Habilita o deshabilita el botón de finalizar pedido
    if (botonFinalizarPedido) {
      if (!enviandoPedido && pedido.length > 0) {
        botonFinalizarPedido.removeAttribute("disabled");
      } else {
        botonFinalizarPedido.setAttribute("disabled", "true");
      }
    }

    // Actualiza contador de articulos
    if (cantidadProductos) {
      const totalUnidades = pedido.reduce((acc, item) => acc + Number(item.cantidad), 0);
      cantidadProductos.textContent = totalUnidades + (totalUnidades === 1 ? " Artículo en tu bolsa" : " Artículos en tu bolsa");
    }
  }

  // Función para eliminar un item del carrito
  window.eliminarItemCarrito = function (index) {
    let pedido = obtenerPedidoGuardado();
    pedido.splice(index, 1);
    guardarPedidoActualizado(pedido);
    renderizarCarrito();
  };

  // Renderiza la interfaz del carrito
  function renderizarCarrito() {
    const pedido = obtenerPedidoGuardado();

    if (!contenedorListaProductos) return;

    if (pedido.length === 0) {
      if (elementoCarritoVacio) elementoCarritoVacio.classList.remove("d-none");

      const listaCarrito = document.getElementById("contenedor-cards-dinamicas");
      if (listaCarrito) listaCarrito.remove();

      actualizarResumenPedido(pedido);
      return;
    }

    if (elementoCarritoVacio) elementoCarritoVacio.classList.add("d-none");

    let listaCarrito = document.getElementById("contenedor-cards-dinamicas");
    if (!listaCarrito) {
      listaCarrito = document.createElement("div");
      listaCarrito.id = "contenedor-cards-dinamicas";
      listaCarrito.className = "d-flex flex-column gap-3 mt-3";
      contenedorListaProductos.appendChild(listaCarrito);
    }

    listaCarrito.innerHTML = "";

    pedido.forEach(function (item, index) {
      const articulo = document.createElement("div");
      articulo.className = "card border-0 shadow-sm rounded-3 p-3 bg-white text-dark d-flex flex-row align-items-center justify-content-between gap-3";
      const precioTotalItem = Number(item.precio) * Number(item.cantidad);

      articulo.innerHTML = `
        <div class="d-flex align-items-center gap-3">
          <img src="${item.vistaPrevia || '../IMG/camisetas.jpg'}" alt="${item.nombre}" class="rounded border" style="width: 75px; height: 75px; object-fit: cover;">
          <div>
            <h5 class="mb-1 fw-bold text-dark">${escapar(item.nombre)}</h5>
            <p class="mb-1 text-muted small">
              Talla: <span class="badge bg-secondary">${escapar(item.talla || 'N/A')}</span> | 
              Color: <span class="text-capitalize fw-semibold">${escapar(item.color || 'Estándar')}</span> |
              Cantidad: <span class="fw-semibold text-dark">${Number(item.cantidad)}</span>
              ${item.diseno ? `<br>Diseño: <span class="text-info">${escapar(item.diseno)}</span>` : ''}
            </p>
            <span class="fw-bold text-tomato">${formatoPrecio(precioTotalItem)}</span>
          </div>
        </div>

        <div class="d-flex align-items-center">
          <button type="button"
                  class="btn btn-outline-danger btn-sm rounded-circle d-flex align-items-center justify-content-center"
                  style="width: 35px; height: 35px;"
                  onclick="eliminarItemCarrito(${index})" title="Eliminar producto">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      `;

      listaCarrito.appendChild(articulo);
    });

    actualizarResumenPedido(pedido);
  }

  function obtenerDatosEnvio() {
    const ciudad = inputCiudad ? inputCiudad.value.trim() : "";
    const telefono = inputTelefono ? inputTelefono.value.trim() : "";
    const barrio = inputBarrio ? inputBarrio.value.trim() : "";
    const direccion = inputDireccion ? inputDireccion.value.trim() : "";

    if (!ciudad || !telefono || !barrio || !direccion) {
      avisar("Completa toda la información antes de finalizar el pedido.", "error");
      return null;
    }
    return { ciudad, telefono, barrio, direccion };
  }

  function redirigirALogin() {
    localStorage.setItem("redirigirDespuesDeLogin", "vista-carrito.html");
    window.location.href = "login.html";
  }

  function normalizarTexto(valor) {
    return String(valor || "").trim().toLowerCase();
  }

  // Busca el id de ProductoVariante según producto (item.id), talla y color
  async function obtenerIdVarianteProducto(item) {
    const idVarianteGuardado = item.productoVarianteId ?? item.idVariante ?? item.varianteId;
    if (idVarianteGuardado) return Number(idVarianteGuardado);

    const productoId = Number(item.id);
    const tallaItem = normalizarTexto(item.talla);
    const colorItem = normalizarTexto(item.color);

    const variantes = await pedir(`/api/productos-variantes/producto/${productoId}`);
    const listaVariantes = Array.isArray(variantes) ? variantes : [];

    const coincidencia = listaVariantes.find((v) => {
      const tallaVar = normalizarTexto(v.tallaNombre);
      const colorVar = normalizarTexto(v.colorNombre);
      const coincideTalla = !tallaItem || tallaVar === tallaItem;
      const coincideColor = !colorItem || colorVar === colorItem;
      return coincideTalla && coincideColor;
    });

    return coincidencia ? Number(coincidencia.id) : null;
  }

  //Finalizar pedido (verifica sesión, crea pedido y crea detalles)

  if (botonFinalizarPedido) {
    botonFinalizarPedido.addEventListener("click", async function () {
      const pedido = obtenerPedidoGuardado();
      if (pedido.length === 0) {
        avisar("Tu carrito está vacío.", "error")
        return;
      }

      const envio = obtenerDatosEnvio();
      if (!envio) return;

      //Verificar sesión 
      if (!leerToken()) {
        redirigirALogin();
        return;
      }

      enviandoPedido = true;
      actualizarResumenPedido(pedido);

      try {
        //Crear el pedido
        const pedidoCreado = await pedir("/api/pedidos", {
          metodo: "POST",
          cuerpo: { envio }
        });

        const pedidoId = pedidoCreado?.id;
        if (!pedidoId) {
          throw new Error("El servidor no devolvió el id del pedido.")
        }

        //Crear los detalles del pedido
        for (const item of pedido) {
          const productoVarianteId = await obtenerIdVarianteProducto(item);
          if (!productoVarianteId) {
            throw new Error(`No se encontró variante para "${item.nombre}" (${item.talla || ""} ${item.color || ""}).`)
          }

          await pedir("/api/detalle_pedidos", {
            metodo: "POST",
            cuerpo: {
              cantidad: Number(item.cantidad),
              disenioId: item.disenioId ? Number(item.disenioId) : null,
              productoVarianteId: Number(productoVarianteId),
              pedidoId: Number(pedidoId)
            }
          });
        }

        localStorage.removeItem(CLAVE_STORAGE_CARRITO);
        renderizarCarrito();
        avisar(`¡Pedido #${pedidoId} creado con éxito!`, "exito");
      } catch (error) {
        console.error("Error al crear el pedido:", error);
        if (error instanceof ErrorApi && (error.status === 401 || error.status === 403)) {
          redirigirALogin();
          return;
        }
        avisar(error.message || "No se pudo completar el pedido.", "error");
      } finally {
        enviandoPedido = false;
        actualizarResumenPedido(obtenerPedidoGuardado());
      }
    });
  }

  renderizarCarrito();
});