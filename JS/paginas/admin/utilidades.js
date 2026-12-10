export const mapaColores = {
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

export const TALLAS_POR_TIPO = {
  camiseta: ["XS", "S", "M", "L", "XL", "XXL"],
  medias: ["23-26", "27-30", "31-34", "35-37", "38-40", "41-43", "44-46"],
  gorra: ["S", "M", "L", "UNICA"],
};

export const IMAGEN_GENERICA =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%23dee2e6'/%3E%3Cpath d='M30 68l14-18 10 12 8-10 14 16H30z' fill='%23adb5bd'/%3E%3Ccircle cx='38' cy='38' r='6' fill='%23adb5bd'/%3E%3C/svg%3E";

export const quitarTildes = (str) =>
  String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export const normalizar = (texto) => quitarTildes(texto).trim().toLowerCase();

export function resolverRutaImagen(imagen, prefijo = "../../") {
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
