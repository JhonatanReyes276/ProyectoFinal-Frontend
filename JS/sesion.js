const CLAVE = 'blankspace.token';

export function guardarToken(token) {
    sessionStorage.setItem(CLAVE, token);
}

export function leerToken() {
    const token = sessionStorage.getItem(CLAVE);
    if (!token) return null;
    const datos = leerDatos(token);
    if (!datos || datos.exp * 1000 <= Date.now()) {
        cerrarSesion();
        return null;
    }
    return token;
}

export function usuarioActual() {
    const token = leerToken();
    if (!token) return null;
    const datos = leerDatos(token);
    return { correo: datos.sub, rol: datos.rol };
}

export function cerrarSesion() {
    sessionStorage.removeItem(CLAVE);
}

function leerDatos(token) {
    try {
        const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(base64), letra => letra.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
        return null;
    }
}
