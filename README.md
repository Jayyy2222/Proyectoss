# Sistema de Gestión Penitenciario

## Arquitectura Modular

Este proyecto ha sido separado en módulos para una mejor organización y mantenibilidad:

### Estructura del Proyecto

```
sistema_penitenciario/
├── index.html                 # Punto de entrada
├── modules/
│   ├── login/
│   │   ├── login.html        # Vista de login
│   │   └── login.js          # Lógica de login
│   └── dashboard/
│       ├── dashboard.html    # Vista del dashboard
│       └── dashboard.js      # Lógica del dashboard
├── assets/
│   ├── css/
│   │   ├── login.css         # Estilos del login
│   │   └── dashboard.css     # Estilos del dashboard
│   └── js/
│       ├── auth.js           # Módulo de autenticación con tokens
│       └── data.js           # Módulo de gestión de datos
└── backend/
    ├── server.js             # Servidor Node.js con API REST
    ├── package.json          # Dependencias del backend
    └── sistema_penitenciario.db  # Base de datos SQLite
```

## Características

### Autenticación con Tokens
- Sistema de login con JWT (JSON Web Tokens)
- Tokens con expiración de 24 horas
- Verificación automática de autenticación

### Gestión de Datos
- **Frontend**: localStorage para persistencia local
- **Backend**: MySQL (XAMPP) para base de datos real
- API REST para comunicación cliente-servidor

### Módulos Separados
- **Login**: Autenticación de usuarios
- **Dashboard**: Panel principal con estadísticas y navegación
- **Internos**: Gestión de presos
- **Celdas**: Administración de celdas
- **Personal**: Control del personal penitenciario
- **Reportes**: Generación de reportes
- **Configuración**: Ajustes del sistema

## Instalación y Ejecución

### Opción 1: Instalación Automática (Recomendado)

1. **Ejecuta el instalador**: Haz doble clic en `install.bat`
2. **Sigue las instrucciones** para configurar XAMPP y la base de datos
3. **Abre `index.html`** en tu navegador

### Opción 2: Instalación Manual

#### Backend (Base de Datos Real)

1. Instalar dependencias:
```bash
cd backend
npm install
```

2. Ejecutar el servidor:
```bash
npm start
# o para desarrollo
npm run dev
```

El servidor correrá en `http://localhost:3000`

### Frontend

1. Abrir `index.html` en el navegador
2. El sistema detectará automáticamente si usar localStorage o la API

### Usuarios de Prueba

- **Admin**: usuario: `admin`, contraseña: `1234`
- **Personal**: usuario: `personal`, contraseña: `1234`

## 🗄️ Configuración de Base de Datos (XAMPP + MySQL)

### Paso 1: Instalar y Configurar XAMPP

1. **Descarga XAMPP**: Ve a https://www.apachefriends.org/ y descarga la versión para Windows
2. **Instala XAMPP**: Ejecuta el instalador y sigue las instrucciones
3. **Inicia XAMPP**: Abre el panel de control de XAMPP y inicia Apache y MySQL

### Paso 2: Crear la Base de Datos

1. **Abre phpMyAdmin**: Ve a http://localhost/phpmyadmin en tu navegador
2. **Crea la base de datos**:
   - Nombre: `sistema_penitenciario`
   - Codificación: `utf8mb4_unicode_ci`

3. **Importa las tablas**: Copia y pega el contenido del archivo `backend/database.sql` en la pestaña "SQL" de phpMyAdmin y ejecuta la consulta.

### Configuración de Conexión

El backend está configurado para conectarse a MySQL con estos parámetros por defecto:

```javascript
const dbConfig = {
    host: 'localhost',
    user: 'root',     // Usuario por defecto de XAMPP
    password: '',     // Contraseña vacía por defecto
    database: 'sistema_penitenciario'
};
```

**Si tienes una contraseña diferente**, modifica el archivo `backend/server.js` o crea un archivo `backend/config.js` basado en `config.example.js`.

```javascript
password: 'tu_contraseña_aqui'
```

### Verificación

Una vez configurado, ejecuta:

```bash
cd backend
npm start
```

Deberías ver:
```
✅ Conectado a la base de datos MySQL (XAMPP).
✅ Base de datos inicializada correctamente.
🚀 Servidor corriendo en http://localhost:3000
📊 Base de datos: sistema_penitenciario (MySQL/XAMPP)
```

## API Endpoints

### Autenticación
- `POST /api/login` - Iniciar sesión

### Dashboard
- `GET /api/dashboard/stats` - Estadísticas del sistema

### Internos
- `GET /api/internos` - Listar internos
- `POST /api/internos` - Crear interno
- `DELETE /api/internos/:id` - Eliminar interno
- `GET /api/internos/recientes` - Internos recientes

### Celdas
- `GET /api/celdas` - Listar celdas
- `POST /api/celdas` - Crear celda

### Personal
- `GET /api/personal` - Listar personal
- `POST /api/personal` - Crear personal

## Tecnologías Utilizadas

### Frontend
- HTML5
- CSS3
- JavaScript (ES6+)
- localStorage para persistencia local

### Backend
- Node.js
- Express.js
- SQLite3
- JWT para autenticación
- bcryptjs para hash de contraseñas

## Seguridad

- Autenticación JWT
- Hash de contraseñas con bcrypt
- Verificación de tokens en rutas protegidas
- CORS habilitado para desarrollo

## Próximos Pasos

1. Implementar validaciones más robustas
2. Agregar roles y permisos más granulares
3. Implementar logging de actividades
4. Agregar tests unitarios
5. Mejorar la UI/UX
6. Implementar notificaciones en tiempo real