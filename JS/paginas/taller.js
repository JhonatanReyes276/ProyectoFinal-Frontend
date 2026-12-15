import { pedir, ErrorApi } from "../api.js";
import { leerToken } from "../sesion.js";
import { conCarga } from "../ui.js";
import { subirImagenASupabase } from "./admin/apiAdmin.js";

const TAMANO_CANVAS = 500;
const ANCHO_MIN = 0.05;
const ANCHO_MAX = 1.5;
const RADIO_ASA = 16;
const DISTANCIA_ROTAR = 34;
const DISENO_INICIAL = { cx: 0.5, cy: 0.42, ancho: 0.3, rot: 0, espejo: false };
const LADO_BORDADO = 480;

const RECARGO_ESTAMPADO = 10000;
const RECARGO_BORDADO = 25000;

const RUTA_PRODUCTOS = "/api/productos";
const RUTA_VARIANTES = "/api/productos-variantes";
const RUTA_TALLAS = "/api/tallas";
const RUTA_COLORES = "/api/colores";
const RUTA_CATEGORIAS_DISENO = "/api/categorias-diseño";
const RUTA_DISENOS = "/api/diseños";

const COLORES = {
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

const IMAGEN_GENERICA =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23dee2e6'/%3E%3Cpath d='M30 68l14-18 10 12 8-10 14 16H30z' fill='%23adb5bd'/%3E%3Ccircle cx='38' cy='38' r='6' fill='%23adb5bd'/%3E%3C/svg%3E";

const contenedorCarrusel = document.getElementById("contenedor-productos");
const mensajeVacio = document.getElementById("listaVacia");
const carrusel = document.getElementById("carruselProductos");
const nombreProducto = document.getElementById("nombre-producto");
const precioProducto = document.getElementById("precio-producto");
const opcionesProducto = document.getElementById("opciones-producto");
const contenedorTallas = document.getElementById("opcionesTallas");
const contenedorColores = document.getElementById("opcionesColores");
const archivoLogo = document.getElementById("archivo-logo");
const controlesDiseno = document.getElementById("controlesDiseno");
const tamanoDiseno = document.getElementById("tamanoDiseno");
const rotacionDiseno = document.getElementById("rotacionDiseno");
const desplazarX = document.getElementById("desplazarX");
const desplazarY = document.getElementById("desplazarY");
const restablecerDiseno = document.getElementById("restablecerDiseno");
const voltearDiseno = document.getElementById("voltearDiseno");
const alternarGuias = document.getElementById("alternarGuias");
const alternarBordado = document.getElementById("alternarBordado");
const chipsEstilo = document.querySelectorAll(".chip-estilo");
const quitarDiseno = document.getElementById("quitarDiseno");
const totalPedido = document.getElementById("totalLista");
const cantidadProducto = document.getElementById("inputCantidadPrenda");
const botonGuardar = document.getElementById("btn-guardar");
const btnIrCarrito = document.getElementById("btn-ir-carrito");
const mensajeEstado = document.getElementById("mensajeEstado");
const selectCategoriaDiseno = document.getElementById("categoriaDiseno");

// Los deslizadores de desplazar van de 0 a 100.
[desplazarX, desplazarY].forEach(function (s) {
  if (s) { s.min = 0; s.max = 100; s.step = 1; }
});


//  ESTADO
let productosTaller = [];   
let categoriasDiseno = [];  // categorias de diseño que vienen de la API
let indiceActual = 0;       // cual producto del carrusel se está viendo


//  FUNCIONES DE AYUDA
function sinTildes(texto) {
  return String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function distancia(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function girar(px, py, angulo) {
  const c = Math.cos(angulo);
  const s = Math.sin(angulo);
  return { x: px * c - py * s, y: px * s + py * c };
}

function normalizar(angulo) {
  return Math.atan2(Math.sin(angulo), Math.cos(angulo));
}

function imantar(angulo) {
  const a = normalizar(angulo);
  const paso = Math.PI / 4;
  const cercano = Math.round(a / paso) * paso;
  return Math.abs(a - cercano) < (3 * Math.PI) / 180 ? cercano : a;
}

function avisar(texto, esError) {
  mensajeEstado.textContent = texto;
  mensajeEstado.className = "small mt-2 mb-0 " + (esError ? "text-warning" : "text-light");
}

function escalaPantalla(canvas) {
  const r = canvas.getBoundingClientRect();
  return r.width ? canvas.width / r.width : 1;
}

function puntoEvento(canvas, e) {
  const r = canvas.getBoundingClientRect();
  const k = canvas.width / r.width;
  return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
}

function idCategoriaDiseno(c) {
  return c.idCategoriaDiseno ?? c.idCategoriaDisenio ?? c.idCategoria ?? c.id;
}

function nombreCategoriaDiseno(c) {
  return c.nombre ?? c.nombreCategoria ?? c.nombreCategoriaDisenio ?? c.categoria ?? "";
}

function normalizarCategoriasDiseno(respuesta) {
  const lista = Array.isArray(respuesta)
    ? respuesta
    : Array.isArray(respuesta?.categorias)
      ? respuesta.categorias
      : Array.isArray(respuesta?.data)
        ? respuesta.data
        : Array.isArray(respuesta?.items)
          ? respuesta.items
          : [];

  return lista.filter(function (c) {
    return c && idCategoriaDiseno(c) != null && nombreCategoriaDiseno(c);
  });
}


//  PRECIOS
function formatearPrecio(valor) {
  return "$" + Number(valor).toLocaleString("es-CO");
}

function recargoDiseno(p) {
  if (!p.diseno) return 0;
  return p.diseno.estilo === "bordado" ? RECARGO_BORDADO : RECARGO_ESTAMPADO;
}

function precioUnitario(p) {
  return Number(p.precio) + recargoDiseno(p);
}


//  API, CARGAR PRENDAS DE LA LISTA
// Arma el objeto de taller con lo que respondio la API
function armarProductoTaller(producto, variantes, item) {
  const conImagen = variantes.find(function (v) { return v.imagenUrl; });
  const colores = [...new Set(variantes.map(function (v) { return v.colorNombre; }))];
  const tallas = [...new Set(variantes.map(function (v) { return v.tallaNombre; }))];

  const blanco = colores.find(function (c) { return sinTildes(c) === "blanco"; });

  return {
    id: producto.idProducto,
    nombre: producto.nombre,
    precio: Number(producto.precio),
    stock: variantes.reduce(function (acc, v) { return acc + (v.stock || 0); }, 0),
    colores: colores,
    tallas: tallas,
    imagen: conImagen ? conImagen.imagenUrl : null,
    variantes: variantes,

    cantidad: Number(item.cantidad) || 1,
    color: blanco || null,
    talla: null,
    diseno: null,
    mostrarGuia: true,
    imgBase: null,
    canvas: null
  };
}

async function cargarProductosDeLista(listaGuardada) {
  if (!listaGuardada.length) return [];

  try {
    const [productos, todasVariantes, tallas, colores] = await Promise.all([
      pedir(RUTA_PRODUCTOS),
      pedir(RUTA_VARIANTES),
      pedir(RUTA_TALLAS),
      pedir(RUTA_COLORES)
    ]);

    const mapaTallas = new Map(tallas.map(t => [Number(t.id), t.nombre]));
    const mapaColores = new Map(colores.map(c => [Number(c.id), c.nombre]));

    return listaGuardada
      .map(item => {
        const producto = productos.find(p => Number(p.idProducto) === Number(item.id));
        if (!producto) return null;

        const variantes = todasVariantes
          .filter(v => Number(v.productoId) === Number(item.id))
          .map(v => ({
            ...v,
            tallaNombre: v.tallaNombre ?? mapaTallas.get(Number(v.tallaId)) ?? "",
            colorNombre: v.colorNombre ?? mapaColores.get(Number(v.colorId)) ?? ""
          }));

        return armarProductoTaller(producto, variantes, item);
      })
      .filter(Boolean);
  } catch (error) {
    console.error("No se pudieron cargar los productos del taller:", error);
    return [];
  }
}

// Igual que en el catalogo, si la variante no trae url se busca
async function completarImagenes(productos) {
  const faltan = productos.filter(function (p) { return !p.imagen; });
  if (faltan.length === 0) return;

  try {
    const imagenes = (await pedir("/api/imagenes-producto")) || [];
    const mapa = new Map(imagenes.map(function (img) { return [Number(img.id), img.imagenUrl]; }));

    faltan.forEach(function (p) {
      const v = p.variantes.find(function (x) { return mapa.has(Number(x.imagenProductoId)); });
      if (v) p.imagen = mapa.get(Number(v.imagenProductoId));
    });
  } catch (error) {
    console.warn("No se pudieron cargar las imágenes de producto:", error);
  }
}

async function cargarCategoriasDiseno() {
  let errorCarga = null;

  try {
    categoriasDiseno = normalizarCategoriasDiseno(await pedir(RUTA_CATEGORIAS_DISENO));
  } catch (error) {
    console.warn("No se pudieron cargar las categorías de diseño:", error);
    categoriasDiseno = [];
    errorCarga = error;
  }

  if (!selectCategoriaDiseno) return;

  selectCategoriaDiseno.innerHTML = "";
  const opcionInicial = document.createElement("option");
  opcionInicial.value = "";
  opcionInicial.textContent = categoriasDiseno.length
    ? "Selecciona una categoría"
    : "No hay categorías disponibles";
  opcionInicial.disabled = true;
  opcionInicial.selected = true;
  selectCategoriaDiseno.appendChild(opcionInicial);

  categoriasDiseno.forEach(function (c) {
    const opcion = document.createElement("option");
    opcion.value = idCategoriaDiseno(c);
    opcion.textContent = nombreCategoriaDiseno(c);
    selectCategoriaDiseno.appendChild(opcion);
  });

  selectCategoriaDiseno.disabled = categoriasDiseno.length === 0;
  if (errorCarga) {
    avisar("No se pudieron cargar las categorías. Vuelve a iniciar sesión.", true);
  }
}

//  EFECTO BORDADO
function crearBordado(img) {
  const escala = Math.min(1, LADO_BORDADO / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * escala));
  const h = Math.max(1, Math.round(img.height * escala));

  const base = document.createElement("canvas");
  base.width = w;
  base.height = h;
  const c = base.getContext("2d");
  c.drawImage(img, 0, 0, w, h);

  const datos = c.getImageData(0, 0, w, h);
  const px = datos.data;
  const paso = 255 / 3;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) {
      px[i + 3] = 0;
      continue;
    }
    px[i] = Math.round(px[i] / paso) * paso;
    px[i + 1] = Math.round(px[i + 1] / paso) * paso;
    px[i + 2] = Math.round(px[i + 2] / paso) * paso;
    px[i + 3] = 255;
  }
  c.putImageData(datos, 0, 0);

  const separacion = Math.max(3, Math.round(Math.max(w, h) / 70));
  c.globalCompositeOperation = "source-atop";
  c.lineCap = "round";

  c.strokeStyle = "rgba(0, 0, 0, 0.28)";
  c.lineWidth = separacion * 0.4;
  for (let x = -h; x < w + h; x += separacion) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x - h, h);
    c.stroke();
  }

  c.strokeStyle = "rgba(255, 255, 255, 0.2)";
  c.lineWidth = separacion * 0.22;
  for (let x = -h + separacion / 2; x < w + h; x += separacion) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x - h, h);
    c.stroke();
  }
  c.globalCompositeOperation = "source-over";

  const sombra = document.createElement("canvas");
  sombra.width = w;
  sombra.height = h;
  const s = sombra.getContext("2d");
  s.drawImage(base, 0, 0);
  s.globalCompositeOperation = "source-in";
  s.fillStyle = "rgba(0, 0, 0, 0.35)";
  s.fillRect(0, 0, w, h);

  const resultado = document.createElement("canvas");
  resultado.width = w;
  resultado.height = h;
  const r = resultado.getContext("2d");
  const desfase = Math.max(1, Math.round(Math.max(w, h) / 220));
  r.drawImage(sombra, desfase, desfase);
  r.drawImage(base, 0, 0);

  return resultado;
}

//  MEDIDAS Y DIBUJO
function medidas(p) {
  const d = p.diseno;
  const ancho = d.ancho * p.canvas.width;
  return {
    x: d.cx * p.canvas.width,
    y: d.cy * p.canvas.height,
    ancho: ancho,
    alto: ancho * (d.img.height / d.img.width)
  };
}

function asas(p, k) {
  const m = medidas(p);
  const d = p.diseno;

  const esquinas = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (s) {
    const g = girar((s[0] * m.ancho) / 2, (s[1] * m.alto) / 2, d.rot);
    return { x: m.x + g.x, y: m.y + g.y };
  });

  const g = girar(0, -m.alto / 2 - DISTANCIA_ROTAR * k, d.rot);
  return { m: m, esquinas: esquinas, rotar: { x: m.x + g.x, y: m.y + g.y } };
}

function zonaEn(p, punto, k) {
  const a = asas(p, k);
  const radio = RADIO_ASA * k;

  if (distancia(punto, a.rotar) <= radio) return "rotar";

  for (let i = 0; i < a.esquinas.length; i++) {
    if (distancia(punto, a.esquinas[i]) <= radio) return "escalar";
  }

  const local = girar(punto.x - a.m.x, punto.y - a.m.y, -p.diseno.rot);
  if (Math.abs(local.x) <= a.m.ancho / 2 && Math.abs(local.y) <= a.m.alto / 2) {
    return "mover";
  }

  return null;
}

function dibujarGuia(ctx, p, k) {
  const a = asas(p, k);

  ctx.save();
  ctx.lineWidth = 1.5 * k;
  ctx.strokeStyle = "#ff6b4a";
  ctx.setLineDash([6 * k, 4 * k]);

  ctx.beginPath();
  a.esquinas.forEach(function (e, i) {
    if (i === 0) ctx.moveTo(e.x, e.y);
    else ctx.lineTo(e.x, e.y);
  });
  ctx.closePath();
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo((a.esquinas[0].x + a.esquinas[1].x) / 2, (a.esquinas[0].y + a.esquinas[1].y) / 2);
  ctx.lineTo(a.rotar.x, a.rotar.y);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 2 * k;
  a.esquinas.forEach(function (e) {
    ctx.beginPath();
    ctx.arc(e.x, e.y, 7 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  ctx.fillStyle = "#ff6b4a";
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(a.rotar.x, a.rotar.y, 8 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function dibujar(p, conGuia) {
  if (!p.canvas || !p.imgBase) return;
  if (conGuia === undefined) conGuia = true;

  const canvas = p.canvas;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const escala = Math.max(canvas.width / p.imgBase.width, canvas.height / p.imgBase.height);
  const w = p.imgBase.width * escala;
  const h = p.imgBase.height * escala;
  const x = (canvas.width - w) / 2;
  const y = (canvas.height - h) / 2;

  const capa = document.createElement("canvas");
  capa.width = canvas.width;
  capa.height = canvas.height;
  const c = capa.getContext("2d");

  c.drawImage(p.imgBase, x, y, w, h);

  c.globalCompositeOperation = "multiply";
  c.fillStyle = COLORES[sinTildes(p.color)] || "#ffffff";
  c.fillRect(0, 0, capa.width, capa.height);

  c.globalCompositeOperation = "destination-in";
  c.drawImage(p.imgBase, x, y, w, h);

  if (p.diseno) {
    const m = medidas(p);
    const d = p.diseno;
    const fuente = (d.estilo === "bordado" && d.imgBordado) ? d.imgBordado : d.img;

    c.globalCompositeOperation = "source-atop";
    c.save();
    c.translate(m.x, m.y);
    c.rotate(d.rot);
    if (d.espejo) c.scale(-1, 1);
    c.drawImage(fuente, -m.ancho / 2, -m.alto / 2, m.ancho, m.alto);
    c.restore();
  }

  ctx.drawImage(capa, 0, 0);

  if (conGuia && p.diseno && p.mostrarGuia) {
    dibujarGuia(ctx, p, escalaPantalla(canvas));
  }
}


//  MOVER CON EL MOUSE 
function actualizarCursor(canvas, p, punto) {
  if (!p.diseno || !p.mostrarGuia) {
    canvas.style.cursor = "default";
    return;
  }

  const zona = zonaEn(p, punto, escalaPantalla(canvas));
  canvas.style.cursor =
    zona === "rotar" ? "crosshair" :
      zona === "escalar" ? "nwse-resize" :
        zona === "mover" ? "move" : "pointer";
}

function activarGestos(canvas, p) {
  const punteros = new Map();
  let modo = null;
  let inicio = {};

  function cambio() {
    dibujar(p);
    sincronizarControles(p);
  }

  canvas.addEventListener("pointerdown", function (e) {
    if (!p.diseno) return;

    const punto = puntoEvento(canvas, e);
    const k = escalaPantalla(canvas);
    const d = p.diseno;

    canvas.setPointerCapture(e.pointerId);
    punteros.set(e.pointerId, punto);

    if (punteros.size === 2) {
      const dedos = Array.from(punteros.values());
      modo = "pellizco";
      inicio = {
        dist: Math.max(distancia(dedos[0], dedos[1]), 1),
        angulo: Math.atan2(dedos[1].y - dedos[0].y, dedos[1].x - dedos[0].x),
        ancho: d.ancho,
        rot: d.rot
      };
      return;
    }

    const zona = p.mostrarGuia ? zonaEn(p, punto, k) : (zonaEn(p, punto, k) === "mover" ? "mover" : null);

    if (zona === "rotar") {
      modo = "rotar";
    } else if (zona === "escalar") {
      modo = "escalar";
      const centro = { x: d.cx * canvas.width, y: d.cy * canvas.height };
      inicio = { dist: Math.max(distancia(punto, centro), 1), ancho: d.ancho };
    } else {
      modo = "mover";

      if (zona === null) {
        d.cx = limitar(punto.x / canvas.width, 0, 1);
        d.cy = limitar(punto.y / canvas.height, 0, 1);
      }
      inicio = { dx: d.cx * canvas.width - punto.x, dy: d.cy * canvas.height - punto.y };
    }

    canvas.style.cursor = "grabbing";
    cambio();
  });

  canvas.addEventListener("pointermove", function (e) {
    const punto = puntoEvento(canvas, e);

    if (!punteros.has(e.pointerId)) {
      actualizarCursor(canvas, p, punto);
      return;
    }

    punteros.set(e.pointerId, punto);

    const d = p.diseno;
    if (!d) return;

    const W = canvas.width;
    const H = canvas.height;

    if (modo === "pellizco" && punteros.size === 2) {
      const dedos = Array.from(punteros.values());
      const dist = distancia(dedos[0], dedos[1]);
      const angulo = Math.atan2(dedos[1].y - dedos[0].y, dedos[1].x - dedos[0].x);

      d.ancho = limitar(inicio.ancho * (dist / inicio.dist), ANCHO_MIN, ANCHO_MAX);
      d.rot = normalizar(inicio.rot + (angulo - inicio.angulo));

    } else if (modo === "mover") {
      d.cx = limitar((punto.x + inicio.dx) / W, 0, 1);
      d.cy = limitar((punto.y + inicio.dy) / H, 0, 1);

    } else if (modo === "escalar") {
      const dist = distancia(punto, { x: d.cx * W, y: d.cy * H });
      d.ancho = limitar(inicio.ancho * (dist / inicio.dist), ANCHO_MIN, ANCHO_MAX);

    } else if (modo === "rotar") {
      d.rot = imantar(Math.atan2(punto.y - d.cy * H, punto.x - d.cx * W) + Math.PI / 2);
    } else {
      return;
    }

    cambio();
  });

  function soltar(e) {
    punteros.delete(e.pointerId);

    if (punteros.size < 2 && modo === "pellizco") modo = null;

    if (punteros.size === 0) {
      modo = null;
      actualizarCursor(canvas, p, puntoEvento(canvas, e));
    }
  }
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);

  canvas.addEventListener("wheel", function (e) {
    if (!p.diseno) return;
    e.preventDefault();

    const factor = e.deltaY < 0 ? 1.06 : 1 / 1.06;
    p.diseno.ancho = limitar(p.diseno.ancho * factor, ANCHO_MIN, ANCHO_MAX);
    cambio();
  }, { passive: false });
}

//  PANEL DERECHO tallas, colores y controles del diseño

function dibujarTallas(p) {
  contenedorTallas.innerHTML = "";

  p.tallas.forEach(function (talla) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "chip-talla" + (p.talla === talla ? " activo" : "");
    boton.textContent = talla;

    boton.addEventListener("click", function () {
      p.talla = talla;
      dibujarTallas(p);
    });

    contenedorTallas.appendChild(boton);
  });
}

function dibujarColores(p) {
  contenedorColores.innerHTML = "";

  p.colores.forEach(function (color) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className =
      "circulo color-" + sinTildes(color) + (p.color === color ? " activo" : "");
    boton.title = color;
    boton.setAttribute("aria-label", color);

    boton.addEventListener("click", function () {
      p.color = color;
      dibujar(p);
      dibujarColores(p);
    });

    contenedorColores.appendChild(boton);
  });
}

function sincronizarControles(p) {
  if (productosTaller[indiceActual] !== p || !p.diseno) return;

  tamanoDiseno.value = Math.round(p.diseno.ancho * 100);
  rotacionDiseno.value = Math.round((p.diseno.rot * 180) / Math.PI);
  if (desplazarX) desplazarX.value = Math.round(p.diseno.cx * 100);
  if (desplazarY) desplazarY.value = Math.round(p.diseno.cy * 100);
}

function actualizarBotonBordado(p) {
  const estilo = p.diseno ? p.diseno.estilo : "estampado";

  if (alternarBordado) {
    const activo = estilo === "bordado";
    alternarBordado.textContent = activo ? "Quitar bordado" : "Bordado";
    alternarBordado.classList.toggle("activo", activo);
  }

  chipsEstilo.forEach(function (chip) {
    chip.classList.toggle("activo", chip.dataset.estilo === estilo);
  });
}

function actualizarPrecioProducto(p) {
  const base = Number(p.precio);
  const recargo = recargoDiseno(p);

  if (recargo === 0) {
    precioProducto.textContent = formatearPrecio(base);
    return;
  }

  const tipo = p.diseno.estilo === "bordado" ? "bordado" : "estampado";
  precioProducto.textContent =
    formatearPrecio(base + recargo) +
    " (" + formatearPrecio(base) + " + " + formatearPrecio(recargo) + " de " + tipo + ")";
}

function cambiarEstilo(estilo) {
  const p = productosTaller[indiceActual];
  if (!p) return;

  if (!p.diseno) {
    avisar("Primero sube un diseño para elegir su estilo.", true);
    return;
  }

  p.diseno.estilo = estilo;
  actualizarBotonBordado(p);
  actualizarPrecioProducto(p);
  actualizarTotal();
  dibujar(p);
}

function actualizarControlesDiseno(p) {
  controlesDiseno.classList.toggle("d-none", !p.diseno);
  alternarGuias.textContent = p.mostrarGuia ? "Ocultar guías" : "Mostrar guías";
  actualizarBotonBordado(p);
  sincronizarControles(p);

  if (selectCategoriaDiseno && p.diseno && p.diseno.categoriaId != null) {
    selectCategoriaDiseno.value = p.diseno.categoriaId;
  }
}

function mostrarProducto(p) {
  nombreProducto.textContent = p.nombre;
  actualizarPrecioProducto(p);
  cantidadProducto.value = p.cantidad;
  cantidadProducto.max = p.stock || "";

  archivoLogo.value = "";
  mensajeEstado.textContent = "";

  dibujarTallas(p);
  dibujarColores(p);
  actualizarControlesDiseno(p);
}

function actualizarTotal() {
  const total = productosTaller.reduce(function (acumulado, producto) {
    return acumulado + precioUnitario(producto) * producto.cantidad;
  }, 0);

  totalPedido.textContent = formatearPrecio(total);
}

//  CARRUSEL
function resolverImagen(imagen) {
  if (!imagen) return IMAGEN_GENERICA;
  if (/^(data:|https?:\/\/|\/)/.test(imagen)) return imagen;
  return "../" + imagen;
}

function renderizarCarrusel() {
  if (productosTaller.length === 0) {
    mensajeVacio.classList.remove("d-none");
    carrusel.classList.add("d-none");
    opcionesProducto.classList.add("d-none");

    nombreProducto.textContent = "";
    precioProducto.textContent = "";

    actualizarTotal();
    return;
  }

  mensajeVacio.classList.add("d-none");
  carrusel.classList.remove("d-none");
  opcionesProducto.classList.remove("d-none");

  contenedorCarrusel.innerHTML = "";

  productosTaller.forEach(function (producto, index) {
    const elemento = document.createElement("div");
    elemento.classList.add("carousel-item");
    if (index === 0) elemento.classList.add("active");

    const canvas = document.createElement("canvas");
    canvas.width = TAMANO_CANVAS;
    canvas.height = TAMANO_CANVAS;
    canvas.classList.add("canvas-prenda");
    canvas.setAttribute("aria-label", "Vista previa de " + producto.nombre);

    producto.canvas = canvas;
    activarGestos(canvas, producto);

    const imagen = new Image();
    // Necesario para que la imagen de Supabase no ensucie el canvas
    imagen.crossOrigin = "anonymous";
    imagen.onload = function () {
      producto.imgBase = imagen;
      dibujar(producto);
    };
    imagen.onerror = function () {
      console.error("No se pudo cargar la imagen:", imagen.src);
    };
    imagen.src = resolverImagen(producto.imagen);

    const contenedorImagen = document.createElement("div");
    contenedorImagen.classList.add("text-center");
    contenedorImagen.appendChild(canvas);
    elemento.appendChild(contenedorImagen);

    contenedorCarrusel.appendChild(elemento);
  });

  indiceActual = 0;
  mostrarProducto(productosTaller[0]);
  actualizarTotal();

  carrusel
    .querySelectorAll(".carousel-control-prev, .carousel-control-next")
    .forEach(function (boton) {
      boton.classList.toggle("d-none", productosTaller.length <= 1);
    });
}

carrusel.addEventListener("slid.bs.carousel", function (evento) {
  const productoActual = productosTaller[evento.to];

  if (productoActual) {
    indiceActual = evento.to;
    mostrarProducto(productoActual);
    dibujar(productoActual);
  }
});

//  SUBIR Y AJUSTAR EL DISEÑO
archivoLogo.addEventListener("change", function () {
  const p = productosTaller[indiceActual];
  const archivo = archivoLogo.files[0];
  if (!p || !archivo) return;

  const tiposValidos = ["image/png", "image/jpeg", "image/webp"];
  if (!tiposValidos.includes(archivo.type)) {
    avisar("El diseño debe ser PNG, JPG o WEBP.", true);
    archivoLogo.value = "";
    return;
  }

  if (archivo.size > 2 * 1024 * 1024) {
    avisar("El archivo pesa más de 2 MB. Prueba con uno más liviano.", true);
    archivoLogo.value = "";
    return;
  }

  const lector = new FileReader();
  lector.onload = function () {
    const img = new Image();
    img.onload = function () {
      const primeraCategoria = categoriasDiseno.length ? idCategoriaDiseno(categoriasDiseno[0]) : null;

      p.diseno = Object.assign(
        {
          img: img,
          nombre: archivo.name,
          archivo: archivo,                 // se sube a Supabase al guardar
          imagenUrl: null,                  // URL publica 
          disenoId: null,                   // id real en la BD (se llena al guardar)
          firma: null,                      // para saber si cambio desde el último guardado
          categoriaId: selectCategoriaDiseno && selectCategoriaDiseno.value
            ? Number(selectCategoriaDiseno.value)
            : primeraCategoria,
          estilo: "estampado",
          imgBordado: crearBordado(img)
        },
        DISENO_INICIAL
      );
      dibujar(p);
      actualizarTotal();

      if (productosTaller[indiceActual] === p) {
        actualizarPrecioProducto(p);
        actualizarControlesDiseno(p);
        avisar("", false);
      }
    };
    img.src = lector.result;
  };
  lector.readAsDataURL(archivo);
});

if (selectCategoriaDiseno) {
  selectCategoriaDiseno.addEventListener("change", function () {
    const p = productosTaller[indiceActual];
    if (!p || !p.diseno) return;
    p.diseno.categoriaId = Number(selectCategoriaDiseno.value);
  });
}

tamanoDiseno.addEventListener("input", function () {
  const p = productosTaller[indiceActual];
  if (!p || !p.diseno) return;

  p.diseno.ancho = limitar(Number(tamanoDiseno.value) / 100, ANCHO_MIN, ANCHO_MAX);
  dibujar(p);
});

rotacionDiseno.addEventListener("input", function () {
  const p = productosTaller[indiceActual];
  if (!p || !p.diseno) return;

  p.diseno.rot = (Number(rotacionDiseno.value) * Math.PI) / 180;
  dibujar(p);
});

if (desplazarX) {
  desplazarX.addEventListener("input", function () {
    const p = productosTaller[indiceActual];
    if (!p || !p.diseno) return;

    p.diseno.cx = limitar(Number(desplazarX.value) / 100, 0, 1);
    dibujar(p);
  });
}

if (desplazarY) {
  desplazarY.addEventListener("input", function () {
    const p = productosTaller[indiceActual];
    if (!p || !p.diseno) return;

    p.diseno.cy = limitar(Number(desplazarY.value) / 100, 0, 1);
    dibujar(p);
  });
}

restablecerDiseno.addEventListener("click", function () {
  const p = productosTaller[indiceActual];
  if (!p || !p.diseno) return;

  Object.assign(p.diseno, DISENO_INICIAL);
  dibujar(p);
  sincronizarControles(p);
});

voltearDiseno.addEventListener("click", function () {
  const p = productosTaller[indiceActual];
  if (!p || !p.diseno) return;

  p.diseno.espejo = !p.diseno.espejo;
  dibujar(p);
});

alternarGuias.addEventListener("click", function () {
  const p = productosTaller[indiceActual];
  if (!p) return;

  p.mostrarGuia = !p.mostrarGuia;
  alternarGuias.textContent = p.mostrarGuia ? "Ocultar guías" : "Mostrar guías";
  dibujar(p);
});

if (alternarBordado) {
  alternarBordado.addEventListener("click", function () {
    const p = productosTaller[indiceActual];
    if (!p || !p.diseno) return;

    cambiarEstilo(p.diseno.estilo === "bordado" ? "estampado" : "bordado");
  });
}

chipsEstilo.forEach(function (chip) {
  chip.addEventListener("click", function () {
    cambiarEstilo(chip.dataset.estilo);
  });
});

quitarDiseno.addEventListener("click", function () {
  const p = productosTaller[indiceActual];
  if (!p) return;

  p.diseno = null;
  archivoLogo.value = "";
  actualizarControlesDiseno(p);
  actualizarPrecioProducto(p);
  actualizarTotal();
  dibujar(p);
});


//  CANTIDA
cantidadProducto.addEventListener("input", function () {
  const p = productosTaller[indiceActual];
  if (!p) return;

  let valor = parseInt(cantidadProducto.value, 10);
  if (isNaN(valor) || valor < 1) valor = 1;
  if (p.stock && valor > p.stock) valor = p.stock;

  p.cantidad = valor;
  actualizarTotal();
});


//  GUARDAR

function crearMiniatura(canvas) {
  const mini = document.createElement("canvas");
  mini.width = 240;
  mini.height = 240;

  const c = mini.getContext("2d");
  c.fillStyle = "#e8e2d5";
  c.fillRect(0, 0, 240, 240);
  c.drawImage(canvas, 0, 0, 240, 240);

  return mini.toDataURL("image/jpeg", 0.7);
}

function leerPedido() {
  try {
    return JSON.parse(localStorage.getItem("miPedido")) || [];
  } catch (error) {
    return [];
  }
}

// Busca la variante real 
function buscarVariante(p) {
  return p.variantes.find(function (v) {
    return v.colorNombre === p.color && v.tallaNombre === p.talla;
  }) || null;
}

// Cuerpo que se envia a POST 
function construirCuerpoDiseno(d) {
  return {
    nombre: d.nombre,
    imagen: d.imagenUrl,
    categoriaDisenioId: d.categoriaId
  };
}

// Sube la imagen y crea el diseño en la API. Devuelve el id real.
// Si el diseño no cambio desde la ultima vez, reutiliza el que ya se creo
async function asegurarDiseno(p) {
  const d = p.diseno;
  const firma = JSON.stringify([d.nombre, d.estilo, d.categoriaId, d.cx, d.cy, d.ancho, d.rot, d.espejo]);

  if (d.disenoId && d.firma === firma) return d.disenoId;

  if (!d.imagenUrl) {
    d.imagenUrl = await subirImagenASupabase(d.archivo);
  }

  if (!d.categoriaId) {
    throw new Error("Selecciona una categoría.");
  }

  if (!d.imagenUrl) {
    throw new Error("La imagen no se pudo subir.");
  }

  const creado = await pedir(RUTA_DISENOS, {
    metodo: "POST",
    cuerpo: construirCuerpoDiseno(d)
  });

  d.disenoId = creado.id ?? creado.idDisenio ?? creado.idDiseno;
  d.firma = firma;
  return d.disenoId;
}

function crearRegistro(p, variante, disenoId) {
  let vistaPrevia = "";
  try {
    dibujar(p, false);
    vistaPrevia = crearMiniatura(p.canvas);
  } catch (error) {
    console.warn("No se pudo crear la vista previa:", error);
  } finally {
    dibujar(p, true);
  }

  return {
    id: p.id,
    productoVarianteId: variante.id,
    disenoId: disenoId,
    nombre: p.nombre,
    cantidad: p.cantidad,
    precio: precioUnitario(p),
    precioBase: Number(p.precio),
    recargoDiseno: recargoDiseno(p),
    talla: p.talla,
    color: p.color,
    diseno: p.diseno ? p.diseno.nombre : null,
    estiloDiseno: p.diseno ? p.diseno.estilo : null,
    ajustesDiseno: p.diseno
      ? {
          cx: p.diseno.cx,
          cy: p.diseno.cy,
          ancho: p.diseno.ancho,
          rot: p.diseno.rot,
          espejo: p.diseno.espejo,
        }
      : null,
    vistaPrevia: vistaPrevia,
  };
}

function irALogin(volver) {
  window.location.href = "login.html?volver=" + encodeURIComponent(volver);
}

// Revisa que todas las prendas esten completas
function validarPrendas() {
  for (let i = 0; i < productosTaller.length; i++) {
    const p = productosTaller[i];
    let problema = null;

    if (!p.color) {
      problema = "Elige un color para «" + p.nombre + "» antes de guardar.";
    } else if (!p.talla) {
      problema = "Elige una talla para «" + p.nombre + "» antes de guardar.";
    } else {
      const variante = buscarVariante(p);
      if (!variante) {
        problema = "«" + p.nombre + "» no está disponible en " + p.color + " talla " + p.talla + ".";
      } else if (p.cantidad > (variante.stock || 0)) {
        problema = "Solo quedan " + (variante.stock || 0) + " unidades de «" + p.nombre +
          "» en " + p.color + " talla " + p.talla + ".";
      }
    }

    if (problema) {
      avisar(problema, true);
      bootstrap.Carousel.getOrCreateInstance(carrusel).to(i);
      return false;
    }
  }
  return true;
}

botonGuardar.addEventListener("click", async function () {
  if (productosTaller.length === 0) return;
  if (!validarPrendas()) return;

  // Crear un diseño en la API requiere sesion iniciada
  const hayDiseno = productosTaller.some(function (p) { return p.diseno; });
  if (hayDiseno && !leerToken()) {
    avisar("Inicia sesión para guardar tus diseños. Te llevamos al login...", true);
    setTimeout(function () { irALogin("taller.html"); }, 1200);
    return;
  }

  try {
    await conCarga(botonGuardar, "Guardando...", async function () {
      const pedido = leerPedido();

      for (const p of productosTaller) {
        const variante = buscarVariante(p);
        const disenoId = p.diseno ? await asegurarDiseno(p) : null;
        const registro = crearRegistro(p, variante, disenoId);

        const posicion = pedido.findIndex(function (item) {
          return item.id === p.id;
        });

        if (posicion === -1) pedido.push(registro);
        else pedido[posicion] = registro;
      }

      try {
        localStorage.setItem("miPedido", JSON.stringify(pedido));
      } catch (error) {
        throw new Error("No se pudo guardar: el almacenamiento está lleno.");
      }

      avisar(
        productosTaller.length === 1
          ? "Producto guardado con éxito."
          : productosTaller.length + " productos guardados con éxito.",
        false,
      );

      if (btnIrCarrito) btnIrCarrito.disabled = false;
    });
    botonGuardar.disabled = true;
  } catch (error) {
    console.error("Error guardando el pedido:", error);
    avisar(
      error instanceof ErrorApi || error instanceof Error
        ? error.message
        : "Ocurrió un error inesperado al guardar.",
      true,
    );
  }
});

//  IR AL CARRITO
if (btnIrCarrito) {
  btnIrCarrito.addEventListener("click", function () {
    const pedidoActual = leerPedido();
    if (!pedidoActual || pedidoActual.length === 0) {
      avisar("Guarda al menos un producto antes de ir al carrito.", true);
      return;
    }

    if (leerToken()) {
      window.location.href = "vista-carrito.html";
    } else {
      irALogin("vista-carrito.html");
    }
  });
}

//  ARRANQUE
async function iniciar() {
  let listaGuardada = [];
  try {
    listaGuardada = JSON.parse(localStorage.getItem("miLista")) || [];
  } catch (error) {
    console.error("Error al leer miLista:", error);
  }

  if (listaGuardada.length > 0) avisar("Cargando prendas...", false);

  const resultados = await Promise.all([
    cargarProductosDeLista(listaGuardada),
    cargarCategoriasDiseno()
  ]);
  productosTaller = resultados[0];
  await completarImagenes(productosTaller);

  if (listaGuardada.length > 0 && productosTaller.length === 0) {
    avisar("No se pudieron cargar las prendas. Intenta de nuevo.", true);
  } else {
    avisar("", false);
  }

  renderizarCarrusel();
}

iniciar();