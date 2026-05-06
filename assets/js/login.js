// login.js

function mostrarTab(tab) {
    const isLogin = tab === 'login';
    document.getElementById('formLogin').style.display    = isLogin ? 'block' : 'none';
    document.getElementById('formRegister').style.display = isLogin ? 'none'  : 'block';
    document.getElementById('tabLogin').classList.toggle('active', isLogin);
    document.getElementById('tabRegister').classList.toggle('active', !isLogin);
    ocultarAlertas();
}

function mostrarError(msg) {
    const el = document.getElementById('authError');
    el.textContent = msg;
    el.classList.add('show');
    document.getElementById('authSuccess').classList.remove('show');
}

function mostrarExito(msg) {
    const el = document.getElementById('authSuccess');
    el.textContent = msg;
    el.classList.add('show');
    document.getElementById('authError').classList.remove('show');
}

function ocultarAlertas() {
    document.getElementById('authError').classList.remove('show');
    document.getElementById('authSuccess').classList.remove('show');
}

// ===== LOGIN =====
async function login(event) {
    event.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const btn      = document.getElementById('loginBtn');

    btn.disabled    = true;
    btn.textContent = 'Verificando...';
    ocultarAlertas();

    try {
        const result = await auth.login(username, password);

        if (result.success) {
            btn.textContent = 'Acceso concedido ✓';
            window.location.href = '../dashboard/dashboard.html';
        } else {
            mostrarError(result.message || 'Usuario o contraseña incorrectos');
            document.getElementById('password').value = '';
            document.getElementById('password').focus();
            btn.disabled    = false;
            btn.textContent = 'Iniciar Sesión';
        }
    } catch (e) {
        mostrarError('Error inesperado. Recargue la página e intente nuevamente.');
        btn.disabled    = false;
        btn.textContent = 'Iniciar Sesión';
    }
}

// ===== REGISTRO =====
async function registrar(event) {
    event.preventDefault();

    const nombre   = document.getElementById('regNombre').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;
    const role     = document.getElementById('regRole').value;
    const btn      = document.getElementById('registerBtn');

    if (password.length < 4) {
        mostrarError('La contraseña debe tener al menos 4 caracteres.');
        return;
    }

    btn.disabled    = true;
    btn.textContent = 'Registrando...';
    ocultarAlertas();

    try {
        const result = await auth.register({ nombre, username, password, role });

        if (result.success) {
            mostrarExito('¡Cuenta creada exitosamente! Ya puedes iniciar sesión.');
            document.getElementById('registerForm').reset();
            setTimeout(() => mostrarTab('login'), 2000);
        } else {
            mostrarError(result.message || 'No se pudo crear la cuenta.');
        }
    } catch (e) {
        mostrarError('Error inesperado. Intente nuevamente.');
    } finally {
        btn.disabled    = false;
        btn.textContent = 'Crear Cuenta';
    }
}

// Si ya está autenticado, ir directo al dashboard
document.addEventListener('DOMContentLoaded', function () {
    if (auth.isAuthenticated()) {
        window.location.href = '../dashboard/dashboard.html';
    }
});
