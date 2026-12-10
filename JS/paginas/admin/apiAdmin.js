import { pedir } from "../../api.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_BUCKET } from "../../config.js";

export async function cargarDatosInventario() {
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

  const categorias = listaCategorias || [];
  const colores = listaColores || [];
  const tallas = listaTallas || [];
  const imagenes = listaImagenes || [];

  const mapaCategorias = new Map(
    categorias.map((c) => [c.idCategoriaPrenda, c.nombre]),
  );

  const variantesPorProducto = new Map();
  (listaVariantes || []).forEach((v) => {
    if (!variantesPorProducto.has(v.productoId)) {
      variantesPorProducto.set(v.productoId, []);
    }
    variantesPorProducto.get(v.productoId).push(v);
  });

  const productos = (listaProductos || []).map((p) => {
    const vars = variantesPorProducto.get(p.idProducto) || [];
    const primeraConImagen = vars.find((v) => v.imagenUrl);

    return {
      id: p.idProducto,
      nombre: p.nombre,
      precio: Number(p.precio),
      idCategoria: p.idCategoria,
      categoriaNombre: mapaCategorias.get(p.idCategoria) || "",
      stock: vars.reduce((acc, v) => acc + (v.stock || 0), 0),
      tallas: [...new Set(vars.map((v) => v.tallaNombre))],
      colores: [...new Set(vars.map((v) => v.colorNombre))],
      imagen: primeraConImagen?.imagenUrl || null,
      imagenProductoId: primeraConImagen?.imagenProductoId || null,
      variantes: vars,
    };
  });

  return { productos, categorias, colores, tallas, imagenes };
}

export async function subirImagenASupabase(archivo) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      "Configura SUPABASE_URL y SUPABASE_ANON_KEY en JS/config.js para subir imágenes.",
    );
  }

  const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
  const extension = (archivo.name.split(".").pop() || "png")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const nombreArchivo = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const urlSubida = `${baseUrl}/storage/v1/object/${SUPABASE_BUCKET}/${nombreArchivo}`;

  const headers = {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": archivo.type || "application/octet-stream",
    "x-upsert": "false",
  };
  if (SUPABASE_ANON_KEY.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }

  const respuesta = await fetch(urlSubida, {
    method: "POST",
    headers,
    body: archivo,
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.json().catch(() => null);
    throw new Error(
      detalle?.message ||
        detalle?.error ||
        `No se pudo subir la imagen a Supabase (${respuesta.status}).`,
    );
  }

  return `${baseUrl}/storage/v1/object/public/${SUPABASE_BUCKET}/${nombreArchivo}`;
}

async function resolverImagenParaProducto({
  archivo,
  idImagenExistente,
  productoActual,
  productos,
}) {
  if (archivo) {
    const imagenUrl = await subirImagenASupabase(archivo);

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
          { metodo: "PUT", cuerpo: { imagenUrl } },
        );
        return actualizada.id;
      }
    }

    const creada = await pedir("/api/imagenes-producto", {
      metodo: "POST",
      cuerpo: { imagenUrl },
    });
    return creada.id;
  }

  if (idImagenExistente) return idImagenExistente;
  if (productoActual?.imagenProductoId) return productoActual.imagenProductoId;

  throw new Error("Debes subir una imagen o elegir una ya guardada.");
}

export async function guardarProductoEnApi({
  productoActual,
  productos,
  nombre,
  precio,
  idCategoria,
  variantesSeleccionadas,
  archivo,
  idImagenExistente,
}) {
  const imagenProductoId = await resolverImagenParaProducto({
    archivo,
    idImagenExistente,
    productoActual,
    productos,
  });

  if (productoActual) {
    const productoId = productoActual.id;
    await pedir(`/api/productos/${productoId}`, {
      metodo: "PUT",
      cuerpo: { nombre, precio, idCategoria },
    });

    const existentes = productoActual.variantes || [];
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

    for (const previa of existentes) {
      const clave = `${previa.colorId}__${previa.tallaId}`;
      if (!clavesNuevas.has(clave)) {
        await pedir(`/api/productos-variantes/${previa.id}`, {
          metodo: "DELETE",
        });
      }
    }
    return;
  }

  const creado = await pedir("/api/productos", {
    metodo: "POST",
    cuerpo: { nombre, precio, idCategoria },
  });

  for (const v of variantesSeleccionadas) {
    await pedir("/api/productos-variantes", {
      metodo: "POST",
      cuerpo: {
        stock: v.stock,
        productoId: creado.idProducto,
        colorId: v.colorId,
        tallaId: v.tallaId,
        imagenProductoId,
      },
    });
  }
}

export async function eliminarProductoEnApi(producto, productos) {
  for (const v of producto.variantes) {
    await pedir(`/api/productos-variantes/${v.id}`, { metodo: "DELETE" });
  }

  await pedir(`/api/productos/${producto.id}`, { metodo: "DELETE" });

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
      await pedir(`/api/imagenes-producto/${imgId}`, { metodo: "DELETE" }).catch(
        () => {},
      );
    }
  }
}
