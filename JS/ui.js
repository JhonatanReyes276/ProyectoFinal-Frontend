import { usuarioActual, cerrarSesion } from './sesion.js';

const NOMBRES_DE_ROL = { CLIENTE: 'Cliente', ADMIN: 'Admin'};


function obtenerBaseRaiz() {
    const ruta = location.pathname.toLowerCase();
    if (ruta.includes('/html/admin/')) return '../../';
    if (ruta.includes('/html/')) return '../';
    return '';
}

export function prepararEncabezado() {
    const usuario = usuarioActual();
    const base = obtenerBaseRaiz();
    
    document.querySelectorAll('[data-ver]').forEach(elemento => {
        const regla = elemento.dataset.ver;
        let visible = true;
        if (regla === 'sin-sesion') visible = !usuario;
        else if (regla === 'con-sesion') visible = Boolean(usuario);
        else visible = Boolean(usuario) && regla.split(',').includes(usuario.rol);
        elemento.hidden = !visible;
    });

    const pagina = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.menu a').forEach(enlace => {
         const hrefArchivo = enlace.getAttribute('href')?.split('/').pop();
        if (hrefArchivo === pagina)  enlace.setAttribute('aria-current', 'page');
    });

    const quien = document.querySelector('#quien');
    if (usuario && quien) {
        quien.replaceChildren();
        const correo = document.createElement('span');
        correo.textContent = usuario.correo;
        const rol = document.createElement('span');
        rol.className = 'rol';
        rol.textContent = NOMBRES_DE_ROL[usuario.rol] ?? usuario.rol;
        quien.append(correo, rol);
    }
    document.querySelector('#salir')?.addEventListener('click', () => {
        cerrarSesion();
        location.href = 'index.html';
    });
}

export function exigirRol(...roles) {
    const usuario = usuarioActual();
    const base = obtenerBaseRaiz();
    if (!usuario) {
        const volver = encodeURIComponent(location.pathname.split('/').pop());
        location.href =  `${base}HTML/login.html?volver=${volver}`;
        return false;
    }
    if (roles.length && !roles.includes(usuario.rol)) {
        const inicioUrl = new URL('../index.html', import.meta.url).href;
        const contenedor = document.querySelector('main') ?? document.body;
        contenedor.innerHTML = `
            <section class="aviso-pagina">
                <h1>Esta sección no es para tu cuenta</h1>
                <p>Ingresaste como ${NOMBRES_DE_ROL[usuario.rol]}. Si necesitas otro permiso, pídeselo al equipo de Blank Space.</p>
                <a class="boton" href="${base}HTML/index.html">Ver inicio</a>
            </section>`;
        return false;
    }
    return true;
}

export function leerFormulario(formulario) {
    return Object.fromEntries(new FormData(formulario).entries());
}

export function mostrarErrores(formulario, errores) {
    limpiarErrores(formulario);
    Object.entries(errores).forEach(([campo, mensaje]) => {
        const entrada = formulario.elements[campo];
        const espacio = formulario.querySelector(`#error-${campo}`);
        if (entrada) entrada.setAttribute('aria-invalid', 'true');
        if (espacio) espacio.textContent = mensaje;
    });
    const primero = formulario.querySelector('[aria-invalid="true"]');
    primero?.focus();
    return Object.keys(errores).length > 0;
}

export function limpiarErrores(formulario) {
    formulario.querySelectorAll('[aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
    formulario.querySelectorAll('.campo-error').forEach(e => (e.textContent = ''));
    const general = formulario.querySelector('.error-general');
    if (general) general.textContent = '';
}

export function mostrarErrorGeneral(formulario, mensaje) {
    const general = formulario.querySelector('.error-general');
    if (general) general.textContent = mensaje;
}

export function avisar(mensaje, tipo = 'exito') {
    const zona = document.querySelector('#avisos');
    const aviso = document.createElement('p');
    aviso.className = `aviso aviso-${tipo}`;
    aviso.textContent = mensaje;
    zona.append(aviso);
    setTimeout(() => aviso.remove(), 5000);
}

export async function conCarga(boton, textoCargando, tarea) {
    const textoOriginal = boton.textContent;
    boton.disabled = true;
    boton.textContent = textoCargando;
    try {
        return await tarea();
    } finally {
        boton.disabled = false;
        boton.textContent = textoOriginal;
    }
}
