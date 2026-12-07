const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const fechaPedido = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function formatoPrecio(valor) {
    return pesos.format(valor ?? 0);
}

export function formatoFecha(texto){
    return fechaPedido.format(new Date(texto));
}

export function escapar(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}
