const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = 3000;
const SECRET_KEY = 'sistema_penitenciario_secret_key_2024';

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Servir archivos estáticos del frontend
app.use(express.static(path.join(__dirname, '..')));

// Configuración de la base de datos MySQL (XAMPP)
const dbConfig = {
    host: 'localhost',
    user: 'root', // Usuario por defecto de XAMPP
    password: '', // Contraseña vacía por defecto en XAMPP
    database: 'sistema_penitenciario',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

// Crear pool de conexiones
const pool = mysql.createPool(dbConfig);
const promisePool = pool.promise();

// Verificar conexión a la base de datos
async function verificarConexion() {
    try {
        const [rows] = await promisePool.execute('SELECT 1');
        console.log('✅ Conectado a la base de datos MySQL (XAMPP).');
        await inicializarBaseDatos();
    } catch (error) {
        console.error('❌ Error al conectar con la base de datos MySQL:', error.message);
        console.log('💡 Asegúrate de que XAMPP esté ejecutándose y la base de datos "sistema_penitenciario" esté creada.');
        console.log('💡 Ejecuta el archivo database.sql en phpMyAdmin para crear las tablas.');
        process.exit(1);
    }
}

// Inicializar tablas
async function inicializarBaseDatos() {
    try {
        // Crear tablas si no existen
        const tablasSQL = [
            `CREATE TABLE IF NOT EXISTS usuarios (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(50) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                role VARCHAR(20) NOT NULL,
                nombre VARCHAR(100) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`,
            `CREATE TABLE IF NOT EXISTS internos (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nombre VARCHAR(100) NOT NULL,
                cedula VARCHAR(20) UNIQUE NOT NULL,
                fecha_ingreso DATE NOT NULL,
                delito VARCHAR(200) NOT NULL,
                pena INT NOT NULL,
                celda VARCHAR(20),
                estado VARCHAR(20) DEFAULT 'activo',
                observaciones TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`,
            `CREATE TABLE IF NOT EXISTS celdas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                numero VARCHAR(20) UNIQUE NOT NULL,
                capacidad INT NOT NULL,
                bloque VARCHAR(10) NOT NULL,
                condicion VARCHAR(20) DEFAULT 'buena',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`,
            `CREATE TABLE IF NOT EXISTS personal (
                id INT AUTO_INCREMENT PRIMARY KEY,
                nombre VARCHAR(100) NOT NULL,
                cedula VARCHAR(20) UNIQUE NOT NULL,
                cargo VARCHAR(50) NOT NULL,
                email VARCHAR(100) NOT NULL,
                telefono VARCHAR(20) NOT NULL,
                estado VARCHAR(20) DEFAULT 'activo',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`
        ];

        for (const sql of tablasSQL) {
            await promisePool.execute(sql);
        }

        // Insertar usuarios por defecto
        const hashedPassword = await bcrypt.hash('1234', 10);
        const usuariosSQL = `
            INSERT IGNORE INTO usuarios (username, password, role, nombre) VALUES
            ('admin', ?, 'Admin', 'Administrador'),
            ('personal', ?, 'Personal', 'Personal Penitenciario')
        `;
        await promisePool.execute(usuariosSQL, [hashedPassword, hashedPassword]);

        console.log('✅ Base de datos inicializada correctamente.');
        iniciarServidor();

    } catch (error) {
        console.error('❌ Error inicializando la base de datos:', error);
        process.exit(1);
    }
}

function iniciarServidor() {
    // Iniciar servidor
    app.listen(PORT, () => {
        console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
        console.log('📊 Base de datos: sistema_penitenciario (MySQL/XAMPP)');
    });
}

// Middleware de autenticación
function verificarToken(req, res, next) {
    const token = req.headers['authorization']?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Token no proporcionado' });
    }

    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) {
            return res.status(401).json({ message: 'Token inválido' });
        }
        req.user = decoded;
        next();
    });
}

// Registro de nuevos usuarios
app.post('/api/register', async (req, res) => {
    try {
        const { username, password, nombre, role } = req.body;
        if (!username || !password || !nombre) {
            return res.status(400).json({ success: false, message: 'Todos los campos son requeridos' });
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        await promisePool.execute(
            'INSERT INTO usuarios (username, password, role, nombre) VALUES (?, ?, ?, ?)',
            [username, hashedPassword, role || 'Personal', nombre]
        );
        res.json({ success: true, message: 'Usuario registrado exitosamente' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ success: false, message: 'El nombre de usuario ya existe' });
        }
        console.error('Error en registro:', error);
        res.status(500).json({ success: false, message: 'Error en el servidor' });
    }
});

// Rutas de autenticación
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        const [rows] = await promisePool.execute(
            'SELECT * FROM usuarios WHERE username = ?',
            [username]
        );

        if (rows.length === 0) {
            return res.status(401).json({ message: 'Usuario o contraseña incorrectos' });
        }

        const user = rows[0];

        if (!bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ message: 'Usuario o contraseña incorrectos' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role, nombre: user.nombre },
            SECRET_KEY,
            { expiresIn: '24h' }
        );

        res.json({
            success: true,
            token: token,
            user: { username: user.username, role: user.role, nombre: user.nombre }
        });
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ message: 'Error en el servidor' });
    }
});

// Rutas protegidas
app.get('/api/dashboard/stats', verificarToken, async (req, res) => {
    try {
        const queries = {
            totalInternos: 'SELECT COUNT(*) as count FROM internos',
            totalCeldas: 'SELECT COUNT(*) as count FROM celdas',
            totalPersonal: 'SELECT COUNT(*) as count FROM personal',
            celdasOcupadas: `
                SELECT COUNT(DISTINCT c.numero) as count
                FROM celdas c
                INNER JOIN internos i ON c.numero = i.celda
            `
        };

        const results = {};

        for (const [key, sql] of Object.entries(queries)) {
            const [rows] = await promisePool.execute(sql);
            results[key] = rows[0].count;
        }

        const tasaOcupacion = results.totalCeldas > 0 ?
            Math.round((results.celdasOcupadas / results.totalCeldas) * 100) : 0;

        res.json({
            totalInternos: results.totalInternos,
            celdasOcupadas: results.celdasOcupadas,
            totalPersonal: results.totalPersonal,
            tasaOcupacion: tasaOcupacion,
            totalCeldas: results.totalCeldas
        });
    } catch (error) {
        console.error('Error obteniendo estadísticas:', error);
        res.status(500).json({ message: 'Error al obtener estadísticas' });
    }
});

// CRUD Internos
app.get('/api/internos', verificarToken, async (req, res) => {
    try {
        const [rows] = await promisePool.execute(
            'SELECT * FROM internos ORDER BY created_at DESC'
        );
        // Mapear fecha_ingreso → fechaIngreso para el frontend
        const mapped = rows.map(r => ({ ...r, fechaIngreso: r.fecha_ingreso }));
        res.json(mapped);
    } catch (error) {
        console.error('Error obteniendo internos:', error);
        res.status(500).json({ message: 'Error al obtener internos' });
    }
});

app.post('/api/internos', verificarToken, async (req, res) => {
    try {
        const { nombre, cedula, delito, pena, celda, estado, observaciones } = req.body;
        // Aceptar fechaIngreso (camelCase del frontend) o fecha_ingreso
        const fecha_ingreso = req.body.fechaIngreso || req.body.fecha_ingreso;

        const [result] = await promisePool.execute(
            `INSERT INTO internos (nombre, cedula, fecha_ingreso, delito, pena, celda, estado, observaciones)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [nombre, cedula, fecha_ingreso, delito, pena, celda, estado || 'activo', observaciones]
        );

        res.json({ id: result.insertId, message: 'Interno registrado exitosamente' });
    } catch (error) {
        console.error('Error registrando interno:', error);
        res.status(500).json({ message: 'Error al registrar interno' });
    }
});

app.delete('/api/internos/:id', verificarToken, async (req, res) => {
    try {
        await promisePool.execute('DELETE FROM internos WHERE id = ?', [req.params.id]);
        res.json({ message: 'Interno eliminado exitosamente' });
    } catch (error) {
        console.error('Error eliminando interno:', error);
        res.status(500).json({ message: 'Error al eliminar interno' });
    }
});

// CRUD Celdas
app.get('/api/celdas', verificarToken, async (req, res) => {
    try {
        const [rows] = await promisePool.execute('SELECT * FROM celdas ORDER BY numero');
        res.json(rows);
    } catch (error) {
        console.error('Error obteniendo celdas:', error);
        res.status(500).json({ message: 'Error al obtener celdas' });
    }
});

app.post('/api/celdas', verificarToken, async (req, res) => {
    try {
        const { numero, capacidad, bloque, condicion } = req.body;

        const [result] = await promisePool.execute(
            'INSERT INTO celdas (numero, capacidad, bloque, condicion) VALUES (?, ?, ?, ?)',
            [numero, capacidad, bloque, condicion || 'buena']
        );

        res.json({ id: result.insertId, message: 'Celda registrada exitosamente' });
    } catch (error) {
        console.error('Error registrando celda:', error);
        res.status(500).json({ message: 'Error al registrar celda' });
    }
});

// CRUD Personal
app.get('/api/personal', verificarToken, async (req, res) => {
    try {
        const [rows] = await promisePool.execute('SELECT * FROM personal ORDER BY created_at DESC');
        res.json(rows);
    } catch (error) {
        console.error('Error obteniendo personal:', error);
        res.status(500).json({ message: 'Error al obtener personal' });
    }
});

app.post('/api/personal', verificarToken, async (req, res) => {
    try {
        const { nombre, cedula, cargo, email, telefono, estado } = req.body;

        const [result] = await promisePool.execute(
            `INSERT INTO personal (nombre, cedula, cargo, email, telefono, estado)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [nombre, cedula, cargo, email, telefono, estado || 'activo']
        );

        res.json({ id: result.insertId, message: 'Personal registrado exitosamente' });
    } catch (error) {
        console.error('Error registrando personal:', error);
        res.status(500).json({ message: 'Error al registrar personal' });
    }
});

// Ruta para obtener internos recientes
app.get('/api/internos/recientes', verificarToken, async (req, res) => {
    try {
        const [rows] = await promisePool.execute(
            'SELECT * FROM internos ORDER BY created_at DESC LIMIT 5'
        );
        const mapped = rows.map(r => ({ ...r, fechaIngreso: r.fecha_ingreso }));
        res.json(mapped);
    } catch (error) {
        console.error('Error obteniendo internos recientes:', error);
        res.status(500).json({ message: 'Error al obtener internos recientes' });
    }
});

// Iniciar verificación de conexión
verificarConexion();