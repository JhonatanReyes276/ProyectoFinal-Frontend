import { pedir } from './api.js';
import { formatoFecha, formatoPrecio, escapar } from './formato.js';
import { exigirRol, conCarga, avisar } from './ui.js';

const ESTADOS_BADGE = {
    PENDIENTE: { texto: 'Pendiente', clase: 'bg-warning text-dark' },
    PAGADO: { texto: 'Pagado', clase: 'bg-info text-dark' },
    ENVIADO: { texto: 'Enviado', clase: 'bg-primary' },
    ENTREGADO: { texto: 'Entregado', clase: 'bg-success' },
    CANCELADO: { texto: 'Cancelado', clase: 'bg-danger' },
};

const ESTADOS_FINALES = new Set(['ENTREGADO', 'CANCELADO']);

let pedidos = [];
let pedidoSeleccionadoId = null;

const cuerpoTabla = document.getElementById('cuerpo-tabla-pedidos');
const badgeTotal = document.getElementById('total-pedidos');
const buscador = document.getElementById('buscador-pedidos');
const filtroEstado = document.getElementById('filtro-estado');
const btnFiltrar = document.getElementById('btn-filtrar-pedidos');

const modalEl = document.getElementById('modalEditarPedido');
const inputModalId = document.getElementById('modal-pedido-id');
const inputModalCliente = document.getElementById('modal-pedido-cliente');
const inputModalDireccion = document.getElementById('modal-pedido-direccion');
const selectModalEstado = document.getElementById('modal-pedido-estado');
const notaBloqueado = document.getElementById('nota-estado-bloqueado');
const btnGuardarEstado = document.getElementById('btn-guardar-estado');

function normalizar(texto) {
    return String(texto ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

function formatearDireccion(envio) {
    if (!envio) return 'Sin dirección registrada';
    const partes = [envio.direccion, envio.barrio, envio.ciudad].filter(Boolean);
    const base = partes.join(', ');
    return envio.telefono ? `${base} (Tel: ${envio.telefono})` : base;
}

function renderizarBadgeEstado(estado) {
    const info = ESTADOS_BADGE[estado] ?? { texto: estado || 'Desconocido', clase: 'bg-secondary' };
    return `<span class="badge ${info.clase}">${escapar(info.texto)}</span>`;
}

function renderizarPedidos(lista) {
    if (!cuerpoTabla) return;

    if (badgeTotal) {
        const n = lista.length;
        badgeTotal.textContent = `Total: ${n} ${n === 1 ? 'pedido' : 'pedidos'}`;
        badgeTotal.className = `badge bg-tomato fw-semibold`;
    }

    if (!lista.length) {
        cuerpoTabla.innerHTML = `
            <tr>
                <td colspan="6" class="text-center py-4 text-muted">
                    No se encontraron pedidos con los filtros seleccionados.
                </td>
            </tr>`;
        return;
    }

    cuerpoTabla.innerHTML = lista
        .map((pedido) => {
            const fecha = pedido.fechaCreacion ? formatoFecha(pedido.fechaCreacion) : '—';
            const total = formatoPrecio(pedido.total);
            return `
                <tr>
                    <td><strong>#${pedido.id}</strong></td>
                    <td>${escapar(pedido.nombreUsuario || `Usuario #${pedido.idUsuario}`)}</td>
                    <td class="text-capitalize">${escapar(fecha)}</td>
                    <td class="fw-semibold">${escapar(total)}</td>
                    <td>${renderizarBadgeEstado(pedido.estado)}</td>
                    <td class="text-center">
                        <button
                            type="button"
                            class="btn btn-sm btn-outline-secondary btn-ver-pedido"
                            data-id="${pedido.id}">
                            Ver Detalles
                        </button>
                    </td>
                </tr>`;
        })
        .join('');
}

function aplicarFiltros() {
    const termino = normalizar(buscador?.value);
    const estado = filtroEstado?.value || '';

    const filtrados = pedidos.filter((p) => {
        const coincideEstado = !estado || p.estado === estado;
        const coincideTexto =
            !termino ||
            String(p.id).includes(termino) ||
            `#${p.id}`.includes(termino) ||
            normalizar(p.nombreUsuario).includes(termino);
        return coincideEstado && coincideTexto;
    });

    renderizarPedidos(filtrados);
}

async function cargarPedidos() {
    if (cuerpoTabla) {
        cuerpoTabla.innerHTML = `
            <tr>
                <td colspan="6" class="text-center py-4 text-muted">Cargando pedidos...</td>
            </tr>`;
    }

    try {
        const respuesta = await pedir('/api/pedidos');
        pedidos = Array.isArray(respuesta) ? respuesta : [];
        aplicarFiltros();
    } catch (error) {
        console.error('Error al cargar pedidos:', error);
        if (cuerpoTabla) {
            cuerpoTabla.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center py-4 text-danger">
                        ${escapar(error.message || 'No se pudieron cargar los pedidos.')}
                    </td>
                </tr>`;
        }
        avisar(error.message || 'No se pudieron cargar los pedidos.', 'error');
    }
}

function abrirModalPedido(id) {
    const pedido = pedidos.find((p) => p.id === id);
    if (!pedido) return;

    pedidoSeleccionadoId = pedido.id;
    if (inputModalId) inputModalId.value = `#${pedido.id}`;
    if (inputModalCliente) inputModalCliente.value = pedido.nombreUsuario || `Usuario #${pedido.idUsuario}`;
    if (inputModalDireccion) inputModalDireccion.value = formatearDireccion(pedido.envio);
    if (selectModalEstado) selectModalEstado.value = pedido.estado;

    const esFinal = ESTADOS_FINALES.has(pedido.estado);
    if (selectModalEstado) selectModalEstado.disabled = esFinal;
    if (btnGuardarEstado) btnGuardarEstado.disabled = esFinal;
    if (notaBloqueado) notaBloqueado.classList.toggle('d-none', !esFinal);

    if (modalEl && typeof bootstrap !== 'undefined') {
        bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
}

async function guardarCambioEstado() {
    if (pedidoSeleccionadoId === null || !selectModalEstado) return;

    const nuevoEstado = selectModalEstado.value;
    try {
        const actualizado = await conCarga(btnGuardarEstado, 'Guardando...', () =>
            pedir(`/api/pedidos/${pedidoSeleccionadoId}/estado`, {
                metodo: 'PUT',
                cuerpo: { estado: nuevoEstado },
            }),
        );

        const idx = pedidos.findIndex((p) => p.id === pedidoSeleccionadoId);
        if (idx !== -1 && actualizado) {
            pedidos[idx] = actualizado;
        }

        if (modalEl && typeof bootstrap !== 'undefined') {
            bootstrap.Modal.getOrCreateInstance(modalEl).hide();
        }

        aplicarFiltros();
        avisar(`Pedido #${pedidoSeleccionadoId} actualizado a ${ESTADOS_BADGE[nuevoEstado]?.texto ?? nuevoEstado}.`);
    } catch (error) {
        console.error('Error actualizando estado:', error);
        avisar(error.message || 'No se pudo actualizar el estado del pedido.', 'error');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (!exigirRol('ADMIN')) return;

    cuerpoTabla?.addEventListener('click', (e) => {
        const boton = e.target.closest('.btn-ver-pedido');
        if (!boton) return;
        abrirModalPedido(Number(boton.dataset.id));
    });

    buscador?.addEventListener('input', aplicarFiltros);
    filtroEstado?.addEventListener('change', aplicarFiltros);
    btnFiltrar?.addEventListener('click', aplicarFiltros);
    btnGuardarEstado?.addEventListener('click', guardarCambioEstado);

    cargarPedidos();
});
