// auth.js - Módulo de autenticación

class Auth {
    constructor() {
        this.tokenKey  = 'auth_token';
        this.userKey   = 'current_user';
        this.token     = null;
        this.currentUser = null;
        this.useAPI    = false;
        this.apiBaseUrl = 'http://localhost:3000/api';
    }

    getUsuarios() {
        return {
            'admin':    { password: '1234', role: 'Admin',    nombre: 'Administrador' },
            'personal': { password: '1234', role: 'Personal', nombre: 'Personal Penitenciario' }
        };
    }

    generateToken(user) {
        const payload = {
            user:   user.usuario || user.username,
            role:   user.role,
            nombre: user.nombre,
            exp:    Date.now() + (24 * 60 * 60 * 1000)
        };
        return btoa(JSON.stringify(payload));
    }

    verifyToken(token) {
        try {
            let payload;
            const parts = token.split('.');

            if (parts.length === 3) {
                // JWT real del backend: decodificar la parte del medio (payload)
                const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
                payload = JSON.parse(atob(base64));
                // El exp del JWT está en segundos, Date.now() en milisegundos
                return payload.exp * 1000 > Date.now() ? payload : null;
            }

            // Token propio (localStorage sin backend): formato base64 directo
            payload = JSON.parse(atob(token));
            return payload.exp > Date.now() ? payload : null;
        } catch (e) {
            return null;
        }
    }

    async login(username, password) {
        // Intentar con el backend (timeout de 3 segundos)
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);

            const response = await fetch(`${this.apiBaseUrl}/login`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ username, password }),
                signal:  controller.signal
            });
            clearTimeout(timer);

            const data = await response.json();

            if (data.success) {
                this.useAPI      = true;
                this.token       = data.token;
                this.currentUser = data.user;
                localStorage.setItem(this.tokenKey, this.token);
                localStorage.setItem(this.userKey, JSON.stringify(this.currentUser));
                return { success: true, user: this.currentUser };
            }

            // Backend respondió pero credenciales incorrectas
            return { success: false, message: data.message || 'Usuario o contraseña incorrectos' };

        } catch (e) {
            // Backend no disponible → usar credenciales locales
        }

        // Fallback: credenciales locales (localStorage)
        const usuarios = this.getUsuarios();
        if (usuarios[username] && usuarios[username].password === password) {
            const user = {
                usuario: username,
                role:    usuarios[username].role,
                nombre:  usuarios[username].nombre
            };
            this.useAPI      = false;
            this.token       = this.generateToken(user);
            this.currentUser = user;
            localStorage.setItem(this.tokenKey, this.token);
            localStorage.setItem(this.userKey, JSON.stringify(user));
            return { success: true, user };
        }

        return { success: false, message: 'Usuario o contraseña incorrectos' };
    }

    async register(userData) {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            const response = await fetch(`${this.apiBaseUrl}/register`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify(userData),
                signal:  controller.signal
            });
            clearTimeout(timer);
            return await response.json();
        } catch (e) {
            return { success: false, message: 'No se pudo conectar con el servidor. Asegúrese de que el backend esté corriendo.' };
        }
    }

    logout() {
        this.token       = null;
        this.currentUser = null;
        this.useAPI      = false;
        localStorage.removeItem(this.tokenKey);
        localStorage.removeItem(this.userKey);
    }

    isAuthenticated() {
        const token = localStorage.getItem(this.tokenKey);
        if (!token) return false;
        const payload = this.verifyToken(token);
        if (!payload) return false;
        this.token       = token;
        this.currentUser = JSON.parse(localStorage.getItem(this.userKey));
        // Restaurar useAPI: si el token es un JWT real (3 partes) vino del backend
        this.useAPI = token.split('.').length === 3;
        return true;
    }

    getCurrentUser() {
        return this.currentUser;
    }

    getToken() {
        return this.token;
    }

    async apiCall(endpoint, options = {}) {
        const defaultOptions = {
            headers: {
                'Authorization': `Bearer ${this.token}`,
                'Content-Type':  'application/json'
            }
        };
        try {
            const response = await fetch(`${this.apiBaseUrl}${endpoint}`, {
                ...defaultOptions,
                ...options,
                headers: { ...defaultOptions.headers, ...options.headers }
            });
            return response.json();
        } catch (e) {
            return null;
        }
    }
}

const auth = new Auth();
