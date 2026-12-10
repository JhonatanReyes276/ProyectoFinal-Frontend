import { pedir, ErrorApi } from '../api.js';
import { guardarToken } from '../sesion.js';
import { conCarga } from '../ui.js';


// 1. LÓGICA DE GIRO (CORTINA ROJA)

const movingPage = document.getElementById('movingPage');
const btnGoToRegister = document.getElementById('btnGoToRegister');
const btnGoToLogin = document.getElementById('btnGoToLogin');

if (btnGoToRegister && movingPage) {
    btnGoToRegister.addEventListener('click', () => {
        movingPage.classList.add('flipped');
    });
}

if (btnGoToLogin && movingPage) {
    btnGoToLogin.addEventListener('click', () => {
        movingPage.classList.remove('flipped');
    });
}


// 2. validacion visual todo momento

const inputs = document.querySelectorAll('form input');
inputs.forEach(input => {
    input.addEventListener('input', () => {
        if (input.checkValidity()) {
            input.classList.remove('is-invalid');
            input.classList.add('is-valid');
        } else {
            input.classList.remove('is-valid');
            input.classList.add('is-invalid');
        }
    });
});


// 3. redireccion al iniciar sesion correctamente

function alIniciarSesionCorrectamente() {
    // Revisamos si venía de otra página con ?volver=algo.html
    const params = new URLSearchParams(window.location.search);
    const volver = params.get('volver');

    if (volver) {
        // Si estaba en Admin o en HTML/, ajustamos o vamos a la ruta
        window.location.href = volver;
    } else {
        window.location.href = '../index.html';
    }
}


// 4. registro de usuario (POST /api/auth/registro)

const registroForm = document.getElementById('registroForm');

if (registroForm) {
    registroForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const nombreCompleto = document.getElementById('nombreRegistro').value.trim();
        const correo = document.getElementById('emailRegistro').value.trim();
        const contrasena = document.getElementById('contrasena').value.trim();
        const boton = registroForm.querySelector('button[type="submit"]');

        try {
            await conCarga(boton, 'Registrando...', async () => {
                // Enviamos los nombres exactos que pide RegistroRequest en Java
                const datos = await pedir('/api/auth/registro', {
                    metodo: 'POST',
                    cuerpo: { nombreCompleto, correo, contrasena }
                });

                let token = datos?.token;
                if (!token) {
                    const loginDatos = await pedir('/api/auth/login', {
                        metodo: 'POST',
                        cuerpo: { correo, contrasena }
                    });
                    token = loginDatos?.token;
                }

                if (token) {
                    guardarToken(token);
                    alert(`¡Cuenta creada con éxito, ${nombreCompleto}!`);
                    alIniciarSesionCorrectamente();
                } else {
                    alert(`¡Cuenta creada con éxito, ${nombreCompleto}! Ahora inicia sesión.`);
                    registroForm.reset();
                    if (movingPage) movingPage.classList.remove('flipped');
                }
            });
        } catch (error) {
            if (error instanceof ErrorApi) {
                alert(`❌ ${error.message}`);
            } else {
                alert('❌ Ocurrió un error inesperado al registrarte.');
            }
        }
    });
}


// 5. inicioi de sesion (POST /api/auth/login)

const loginForm = document.getElementById('loginForm');

if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const correo = document.getElementById('emailLogin').value.trim();
        const contrasena = document.getElementById('contrasenaLogin').value.trim();
        const boton = loginForm.querySelector('button[type="submit"]');

        try {
            await conCarga(boton, 'Ingresando...', async () => {
                // se envian los nombres exactos que pide LoginRequest en Java
                const datos = await pedir('/api/auth/login', {
                    metodo: 'POST',
                    cuerpo: { correo, contrasena }
                });

                //  aqui se Guarda el TokenResponse (datos.token)
                guardarToken(datos.token);
                alert('¡Bienvenido de nuevo!');
                alIniciarSesionCorrectamente();
            });
        } catch (error) {
            if (error instanceof ErrorApi) {
                alert(`❌ ${error.message}`);
            } else {
                alert('❌ Correo o contraseña incorrectos.');
            }
        }
    });
}

// requisitos contraseña
if (registroForm) {
    const contrasena = registroForm.querySelector('#contrasena');
    const requisitos = registroForm.querySelector('.requisitos');
    const botonMostrar = registroForm.querySelector('#mostrarContrasena');

    if (contrasena && requisitos) {
        contrasena.addEventListener('input', () => {
            const valor = contrasena.value;
            requisitos.classList.toggle('mostrar', valor.length > 0);

            document.getElementById('longitud').classList.toggle('valido', valor.length >= 8 && valor.length <= 72);
            document.getElementById('mayuscula').classList.toggle('valido', /[A-Z]/.test(valor));
            document.getElementById('minuscula').classList.toggle('valido', /[a-z]/.test(valor));
            document.getElementById('numero').classList.toggle('valido', /[0-9]/.test(valor));
            document.getElementById('especial').classList.toggle('valido', /[^A-Za-z0-9]/.test(valor));
        });
    }

    if (contrasena && botonMostrar) {
        const icono = botonMostrar.querySelector('i');
        botonMostrar.addEventListener('click', () => {
            if (contrasena.type === 'password') {
                contrasena.type = 'text';
                icono.classList.replace('fa-eye', 'fa-eye-slash');
            } else {
                contrasena.type = 'password';
                icono.classList.replace('fa-eye-slash', 'fa-eye');
            }
        });
    }
}

const contrasenaLogin = document.getElementById('contrasenaLogin');
const botonMostrarLogin = document.getElementById('mostrarContrasenaLogin');

if (contrasenaLogin && botonMostrarLogin) {
    const iconoLogin = botonMostrarLogin.querySelector('i');
    botonMostrarLogin.addEventListener('click', () => {
        if (contrasenaLogin.type === 'password') {
            contrasenaLogin.type = 'text';
            if (iconoLogin) iconoLogin.classList.replace('fa-eye', 'fa-eye-slash');
        } else {
            contrasenaLogin.type = 'password';
            if (iconoLogin) iconoLogin.classList.replace('fa-eye-slash', 'fa-eye');
        }
    });
}


// 6. recuperación de contraseña (POST /api/auth/olvide-contrasena y /api/auth/restablecer-contrasena)

const modalRecuperarEl = document.getElementById('modalRecuperar');
const alertaRecuperar = document.getElementById('alertaRecuperar');
const formSolicitarCodigo = document.getElementById('formSolicitarCodigo');
const formRestablecerContrasena = document.getElementById('formRestablecerContrasena');
const correoRecuperarInput = document.getElementById('correoRecuperar');
const codigoRecuperarInput = document.getElementById('codigoRecuperar');
const nuevaContrasenaInput = document.getElementById('nuevaContrasenaRecuperar');
const mostrarNuevaContrasenaBtn = document.getElementById('mostrarNuevaContrasena');
const requisitosRecuperar = document.getElementById('requisitosRecuperar');
const btnVolverPaso1 = document.getElementById('btnVolverPaso1');

let correoEnRecuperacion = '';

function mostrarAlertaRecuperar(tipo, texto) {
    if (!alertaRecuperar) return;
    alertaRecuperar.className = `alert alert-${tipo} small py-2`;
    alertaRecuperar.textContent = texto;
}

function ocultarAlertaRecuperar() {
    if (!alertaRecuperar) return;
    alertaRecuperar.className = 'alert d-none small py-2';
    alertaRecuperar.textContent = '';
}

function irAPaso1() {
    ocultarAlertaRecuperar();
    formSolicitarCodigo?.classList.remove('d-none');
    formRestablecerContrasena?.classList.add('d-none');
    formRestablecerContrasena?.reset();
    requisitosRecuperar?.classList.remove('mostrar');
    formRestablecerContrasena?.querySelectorAll('input').forEach(i => i.classList.remove('is-valid', 'is-invalid'));
}

function cumpleRequisitosContrasena(valor) {
    return (
        valor.length >= 8 &&
        valor.length <= 20 &&
        /[A-Z]/.test(valor) &&
        /[a-z]/.test(valor) &&
        /[0-9]/.test(valor) &&
        /[^A-Za-z0-9]/.test(valor)
    );
}

if (modalRecuperarEl) {
    modalRecuperarEl.addEventListener('show.bs.modal', () => {
        irAPaso1();
        const correoLogin = document.getElementById('emailLogin')?.value.trim();
        if (correoLogin && correoRecuperarInput) {
            correoRecuperarInput.value = correoLogin;
        }
    });
}

if (btnVolverPaso1) {
    btnVolverPaso1.addEventListener('click', irAPaso1);
}

if (nuevaContrasenaInput && requisitosRecuperar) {
    nuevaContrasenaInput.addEventListener('input', () => {
        const valor = nuevaContrasenaInput.value;
        requisitosRecuperar.classList.toggle('mostrar', valor.length > 0);
        document.getElementById('recLongitud')?.classList.toggle('valido', valor.length >= 8 && valor.length <= 20);
        document.getElementById('recMayuscula')?.classList.toggle('valido', /[A-Z]/.test(valor));
        document.getElementById('recMinuscula')?.classList.toggle('valido', /[a-z]/.test(valor));
        document.getElementById('recNumero')?.classList.toggle('valido', /[0-9]/.test(valor));
        document.getElementById('recEspecial')?.classList.toggle('valido', /[^A-Za-z0-9]/.test(valor));
    });
}

if (nuevaContrasenaInput && mostrarNuevaContrasenaBtn) {
    const icono = mostrarNuevaContrasenaBtn.querySelector('i');
    mostrarNuevaContrasenaBtn.addEventListener('click', () => {
        if (nuevaContrasenaInput.type === 'password') {
            nuevaContrasenaInput.type = 'text';
            if (icono) icono.classList.replace('fa-eye', 'fa-eye-slash');
        } else {
            nuevaContrasenaInput.type = 'password';
            if (icono) icono.classList.replace('fa-eye-slash', 'fa-eye');
        }
    });
}

if (formSolicitarCodigo) {
    formSolicitarCodigo.addEventListener('submit', async (e) => {
        e.preventDefault();
        ocultarAlertaRecuperar();

        const correo = correoRecuperarInput.value.trim();
        const boton = formSolicitarCodigo.querySelector('button[type="submit"]');

        try {
            await conCarga(boton, 'Enviando...', async () => {
                await pedir('/api/auth/olvide-contrasena', {
                    metodo: 'POST',
                    cuerpo: { correo }
                });

                correoEnRecuperacion = correo;
                formSolicitarCodigo.classList.add('d-none');
                formRestablecerContrasena.classList.remove('d-none');
                mostrarAlertaRecuperar(
                    'info',
                    'Si el correo está registrado, enviamos un código de 6 dígitos (válido por 15 minutos).'
                );
                codigoRecuperarInput?.focus();
            });
        } catch (error) {
            mostrarAlertaRecuperar(
                'danger',
                error instanceof ErrorApi ? error.message : 'No se pudo enviar el código. Intenta de nuevo.'
            );
        }
    });
}

if (formRestablecerContrasena) {
    formRestablecerContrasena.addEventListener('submit', async (e) => {
        e.preventDefault();
        ocultarAlertaRecuperar();

        const codigo = codigoRecuperarInput.value.trim();
        const nuevaContrasena = nuevaContrasenaInput.value.trim();
        const boton = formRestablecerContrasena.querySelector('button[type="submit"]');

        if (!cumpleRequisitosContrasena(nuevaContrasena)) {
            mostrarAlertaRecuperar(
                'warning',
                'La nueva contraseña debe tener entre 8 y 20 caracteres, mayúscula, minúscula, número y carácter especial.'
            );
            return;
        }

        try {
            await conCarga(boton, 'Actualizando...', async () => {
                await pedir('/api/auth/restablecer-contrasena', {
                    metodo: 'POST',
                    cuerpo: { correo: correoEnRecuperacion, codigo, nuevaContrasena }
                });

                const modal = window.bootstrap?.Modal.getInstance(modalRecuperarEl);
                modal?.hide();

                const emailLogin = document.getElementById('emailLogin');
                if (emailLogin) emailLogin.value = correoEnRecuperacion;
                alert('✅ ¡Contraseña actualizada! Ya puedes iniciar sesión.');
                contrasenaLogin?.focus();
            });
        } catch (error) {
            mostrarAlertaRecuperar(
                'danger',
                error instanceof ErrorApi ? error.message : 'No se pudo restablecer la contraseña.'
            );
        }
    });
}