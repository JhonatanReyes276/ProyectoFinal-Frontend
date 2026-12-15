import { API_URL } from './config.js';
import { leerToken, cerrarSesion } from './sesion.js';

export class ErrorApi extends Error {
    constructor(status, mensaje, campos = {}) {
        super(mensaje);
        this.status = status;
        this.campos = campos;
    }
}

export async function pedir(ruta, { metodo = 'GET', cuerpo } = {}) {
    const encabezados = {};
    if (cuerpo !== undefined) encabezados['Content-Type'] = 'application/json';

    const rutaPublica = ruta === '/api/categorias-diseño';
    const token = ruta.startsWith('/api/auth/') || rutaPublica ? null : leerToken();
    if (token) encabezados['Authorization'] = `Bearer ${token}`;

    let respuesta;
    try {
        respuesta = await fetch(API_URL + ruta, {
            method: metodo,
            headers: encabezados,
            body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
        });
    } catch {
        throw new ErrorApi(0, 'No se pudo hablar con la API. Puede estar apagada, despertando en Render (tarda hasta un minuto) o bloqueando este sitio por CORS. Abre la consola con F12 para ver cuál es.');
    }

    if (respuesta.status === 204) return null;
    const datos = await respuesta.json().catch(() => null);
    if (respuesta.ok) return datos;

    if (respuesta.status === 401 && token) {
        cerrarSesion();
        throw new ErrorApi(401, 'Tu sesión venció. Vuelve a ingresar.');
    }
    if (respuesta.status === 403) {
        throw new ErrorApi(403, 'Tu cuenta no tiene permiso para hacer esto.');
    }
    throw new ErrorApi(respuesta.status, datos?.mensaje ?? `El servidor respondió ${respuesta.status}.`, datos?.campos ?? {});
}
