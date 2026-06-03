const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.SECRET_KEY || 'sistema_penitenciario_secret_key_2024';

// ─── Conexión MySQL (XAMPP) ──────────────────────────────────────────────────
const pool = mysql.createPool({
    host:            process.env.DB_HOST     || 'localhost',
    user:            process.env.DB_USER     || 'root',
    password:        process.env.DB_PASSWORD || '',
    database:        process.env.DB_NAME     || 'sistema_penitenciario',
    waitForConnections: true,
    connectionLimit: 10
});

async function inicializarBD() {
    const conn = await pool.getConnection();
    try {
        await conn.query(`
            CREATE TABLE IF NOT EXISTS usuarios (
                id         INT AUTO_INCREMENT PRIMARY KEY,
                username   VARCHAR(50)  UNIQUE NOT NULL,
                password   VARCHAR(255) NOT NULL,
                role       VARCHAR(20)  NOT NULL DEFAULT 'Personal',
                nombre     VARCHAR(100) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        await conn.query(`
            CREATE TABLE IF NOT EXISTS internos (
                id            INT AUTO_INCREMENT PRIMARY KEY,
                nombre        VARCHAR(100) NOT NULL,
                cedula        VARCHAR(20)  UNIQUE NOT NULL,
                alias         VARCHAR(50),
                foto          MEDIUMTEXT,
                fecha_ingreso DATE NOT NULL,
                delito        VARCHAR(200) NOT NULL,
                pena          INT NOT NULL,
                celda         VARCHAR(20),
                estado        VARCHAR(20) DEFAULT 'activo',
                observaciones TEXT,
                created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        // Migración: agregar columnas si la tabla ya existía
        try { await conn.query('ALTER TABLE internos ADD COLUMN alias VARCHAR(50)'); } catch(e) {}
        try { await conn.query('ALTER TABLE internos ADD COLUMN foto MEDIUMTEXT'); } catch(e) {}
        await conn.query(`
            CREATE TABLE IF NOT EXISTS celdas (
                id        INT AUTO_INCREMENT PRIMARY KEY,
                numero    VARCHAR(20) UNIQUE NOT NULL,
                capacidad INT NOT NULL,
                bloque    VARCHAR(10) NOT NULL,
                condicion VARCHAR(20) DEFAULT 'buena',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        await conn.query(`
            CREATE TABLE IF NOT EXISTS personal (
                id       INT AUTO_INCREMENT PRIMARY KEY,
                nombre   VARCHAR(100) NOT NULL,
                cedula   VARCHAR(20)  UNIQUE NOT NULL,
                cargo    VARCHAR(50)  NOT NULL,
                email    VARCHAR(100) NOT NULL,
                telefono VARCHAR(20)  NOT NULL,
                estado   VARCHAR(20) DEFAULT 'activo',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await conn.query(`
            CREATE TABLE IF NOT EXISTS videollamadas (
                id               INT AUTO_INCREMENT PRIMARY KEY,
                interno_id       INT NOT NULL,
                nombre_visitante VARCHAR(100) NOT NULL,
                relacion         VARCHAR(50)  NOT NULL,
                fecha            DATE NOT NULL,
                hora             TIME NOT NULL,
                duracion         INT NOT NULL DEFAULT 30,
                enlace           TEXT,
                estado           VARCHAR(20) DEFAULT 'programada',
                notas            TEXT,
                started_at       TIMESTAMP NULL,
                created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        try { await conn.query('ALTER TABLE videollamadas ADD COLUMN started_at TIMESTAMP NULL'); } catch(e) {}

        const hash = await bcrypt.hash('1234', 10);
        await conn.query(
            `INSERT IGNORE INTO usuarios (username, password, role, nombre) VALUES
             ('admin',    ?, 'Admin',    'Administrador'),
             ('personal', ?, 'Personal', 'Personal Penitenciario')`,
            [hash, hash]
        );

        console.log('✅ Base de datos MySQL lista.');
    } finally {
        conn.release();
    }
}

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

function verificarToken(req, res, next) {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Token no proporcionado' });

    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) return res.status(401).json({ message: 'Token inválido' });
        req.user = decoded;
        next();
    });
}

function soloAdmin(req, res, next) {
    if (req.user?.role !== 'Admin')
        return res.status(403).json({ message: 'Acción restringida a administradores' });
    next();
}

// ─── Auth ────────────────────────────────────────────────────────────────────
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password)
        return res.status(400).json({ success: false, message: 'Usuario y contraseña requeridos' });

    const [rows] = await pool.query('SELECT * FROM usuarios WHERE username = ?', [username]);
    const user = rows[0];

    if (!user || !bcrypt.compareSync(password, user.password))
        return res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos' });

    const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role, nombre: user.nombre },
        SECRET_KEY,
        { expiresIn: '24h' }
    );

    res.json({
        success: true,
        token,
        user: { username: user.username, role: user.role, nombre: user.nombre }
    });
});

app.post('/api/register', verificarToken, soloAdmin, async (req, res) => {
    const { username, password, nombre, role } = req.body;
    if (!username || !password || !nombre)
        return res.status(400).json({ success: false, message: 'Todos los campos son requeridos' });

    try {
        await pool.query(
            'INSERT INTO usuarios (username, password, role, nombre) VALUES (?, ?, ?, ?)',
            [username, await bcrypt.hash(password, 10), role || 'Personal', nombre]
        );
        res.json({ success: true, message: 'Usuario registrado exitosamente' });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY')
            return res.status(400).json({ success: false, message: 'El nombre de usuario ya existe' });
        res.status(500).json({ success: false, message: 'Error en el servidor' });
    }
});

// ─── Dashboard ───────────────────────────────────────────────────────────────
app.get('/api/dashboard/stats', verificarToken, async (req, res) => {
    const [[{ totalInternos }]]  = await pool.query('SELECT COUNT(*) AS totalInternos FROM internos');
    const [[{ totalCeldas }]]    = await pool.query('SELECT COUNT(*) AS totalCeldas FROM celdas');
    const [[{ totalPersonal }]]  = await pool.query('SELECT COUNT(*) AS totalPersonal FROM personal');
    const [[{ celdasOcupadas }]] = await pool.query(
        `SELECT COUNT(DISTINCT c.numero) AS celdasOcupadas
         FROM celdas c INNER JOIN internos i ON c.numero = i.celda`
    );

    const tasaOcupacion = totalCeldas > 0 ? Math.round((celdasOcupadas / totalCeldas) * 100) : 0;
    res.json({ totalInternos, totalCeldas, totalPersonal, celdasOcupadas, tasaOcupacion });
});

// ─── Internos ────────────────────────────────────────────────────────────────
app.get('/api/internos/recientes', verificarToken, async (req, res) => {
    const [rows] = await pool.query(
        'SELECT *, fecha_ingreso AS fechaIngreso FROM internos ORDER BY created_at DESC LIMIT 5'
    );
    res.json(rows);
});

app.get('/api/internos', verificarToken, async (req, res) => {
    const [rows] = await pool.query(
        'SELECT *, fecha_ingreso AS fechaIngreso FROM internos ORDER BY created_at DESC'
    );
    res.json(rows);
});

app.get('/api/internos/:id', verificarToken, async (req, res) => {
    const [rows] = await pool.query(
        'SELECT *, fecha_ingreso AS fechaIngreso FROM internos WHERE id = ?', [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Interno no encontrado' });
    res.json(rows[0]);
});

app.post('/api/internos', verificarToken, async (req, res) => {
    const { nombre, cedula, alias, foto, delito, pena, celda, estado, observaciones } = req.body;
    const fechaIngreso = req.body.fechaIngreso || req.body.fecha_ingreso;

    if (!nombre || !cedula || !delito || !pena || !fechaIngreso)
        return res.status(400).json({ message: 'Faltan campos requeridos' });

    try {
        const [result] = await pool.query(
            `INSERT INTO internos (nombre, cedula, alias, foto, fecha_ingreso, delito, pena, celda, estado, observaciones)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [nombre, cedula, alias || null, foto || null, fechaIngreso, delito, pena, celda || null, estado || 'activo', observaciones || null]
        );
        res.status(201).json({ id: result.insertId, message: 'Interno registrado exitosamente' });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY')
            return res.status(400).json({ message: 'La cédula ya está registrada' });
        res.status(500).json({ message: 'Error al registrar interno' });
    }
});

app.put('/api/internos/:id', verificarToken, async (req, res) => {
    const { nombre, cedula, alias, foto, delito, pena, celda, estado, observaciones } = req.body;
    const fechaIngreso = req.body.fechaIngreso || req.body.fecha_ingreso;

    const [result] = await pool.query(
        `UPDATE internos SET nombre=?, cedula=?, alias=?, foto=?, fecha_ingreso=?, delito=?, pena=?, celda=?, estado=?, observaciones=?
         WHERE id=?`,
        [nombre, cedula, alias || null, foto || null, fechaIngreso, delito, pena, celda || null, estado, observaciones || null, req.params.id]
    );

    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Interno no encontrado' });
    res.json({ message: 'Interno actualizado exitosamente' });
});

app.delete('/api/internos/:id', verificarToken, soloAdmin, async (req, res) => {
    const [result] = await pool.query('DELETE FROM internos WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Interno no encontrado' });
    res.json({ message: 'Interno eliminado exitosamente' });
});

// ─── Celdas ──────────────────────────────────────────────────────────────────
app.get('/api/celdas', verificarToken, async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM celdas ORDER BY numero');
    res.json(rows);
});

app.get('/api/celdas/:id', verificarToken, async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM celdas WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Celda no encontrada' });
    res.json(rows[0]);
});

app.post('/api/celdas', verificarToken, soloAdmin, async (req, res) => {
    const { numero, capacidad, bloque, condicion } = req.body;
    if (!numero || !capacidad || !bloque)
        return res.status(400).json({ message: 'Faltan campos requeridos' });

    try {
        const [result] = await pool.query(
            'INSERT INTO celdas (numero, capacidad, bloque, condicion) VALUES (?, ?, ?, ?)',
            [numero, capacidad, bloque, condicion || 'buena']
        );
        res.status(201).json({ id: result.insertId, message: 'Celda registrada exitosamente' });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY')
            return res.status(400).json({ message: 'El número de celda ya existe' });
        res.status(500).json({ message: 'Error al registrar celda' });
    }
});

app.put('/api/celdas/:id', verificarToken, soloAdmin, async (req, res) => {
    const { numero, capacidad, bloque, condicion } = req.body;
    const [result] = await pool.query(
        'UPDATE celdas SET numero=?, capacidad=?, bloque=?, condicion=? WHERE id=?',
        [numero, capacidad, bloque, condicion, req.params.id]
    );
    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Celda no encontrada' });
    res.json({ message: 'Celda actualizada exitosamente' });
});

app.delete('/api/celdas/:id', verificarToken, soloAdmin, async (req, res) => {
    const [result] = await pool.query('DELETE FROM celdas WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Celda no encontrada' });
    res.json({ message: 'Celda eliminada exitosamente' });
});

// ─── Personal ────────────────────────────────────────────────────────────────
app.get('/api/personal', verificarToken, async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM personal ORDER BY created_at DESC');
    res.json(rows);
});

app.get('/api/personal/:id', verificarToken, async (req, res) => {
    const [rows] = await pool.query('SELECT * FROM personal WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Personal no encontrado' });
    res.json(rows[0]);
});

app.post('/api/personal', verificarToken, soloAdmin, async (req, res) => {
    const { nombre, cedula, cargo, email, telefono, estado } = req.body;
    if (!nombre || !cedula || !cargo || !email || !telefono)
        return res.status(400).json({ message: 'Faltan campos requeridos' });

    try {
        const [result] = await pool.query(
            'INSERT INTO personal (nombre, cedula, cargo, email, telefono, estado) VALUES (?, ?, ?, ?, ?, ?)',
            [nombre, cedula, cargo, email, telefono, estado || 'activo']
        );
        res.status(201).json({ id: result.insertId, message: 'Personal registrado exitosamente' });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY')
            return res.status(400).json({ message: 'La cédula ya está registrada' });
        res.status(500).json({ message: 'Error al registrar personal' });
    }
});

app.put('/api/personal/:id', verificarToken, soloAdmin, async (req, res) => {
    const { nombre, cedula, cargo, email, telefono, estado } = req.body;
    const [result] = await pool.query(
        'UPDATE personal SET nombre=?, cedula=?, cargo=?, email=?, telefono=?, estado=? WHERE id=?',
        [nombre, cedula, cargo, email, telefono, estado, req.params.id]
    );
    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Personal no encontrado' });
    res.json({ message: 'Personal actualizado exitosamente' });
});

app.delete('/api/personal/:id', verificarToken, soloAdmin, async (req, res) => {
    const [result] = await pool.query('DELETE FROM personal WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Personal no encontrado' });
    res.json({ message: 'Personal eliminado exitosamente' });
});

// ─── Videollamadas ───────────────────────────────────────────────────────────
app.get('/api/videollamadas', verificarToken, async (req, res) => {
    const [rows] = await pool.query(`
        SELECT
            v.id, v.interno_id, v.nombre_visitante, v.relacion,
            DATE_FORMAT(v.fecha, '%Y-%m-%d')   AS fecha,
            TIME_FORMAT(v.hora,  '%H:%i')       AS hora,
            v.duracion, v.enlace, v.estado, v.notas,
            v.started_at,
            i.nombre AS interno_nombre,
            i.cedula AS interno_cedula
        FROM videollamadas v
        LEFT JOIN internos i ON v.interno_id = i.id
        ORDER BY v.fecha DESC, v.hora DESC
    `);
    res.json(rows);
});

app.post('/api/videollamadas', verificarToken, async (req, res) => {
    const { interno_id, nombre_visitante, relacion, fecha, hora, duracion, notas } = req.body;
    if (!interno_id || !nombre_visitante || !relacion || !fecha || !hora)
        return res.status(400).json({ message: 'Faltan campos requeridos' });

    const enlace = `https://meet.jit.si/SGEP-${interno_id}-${Date.now()}`;

    const [result] = await pool.query(
        `INSERT INTO videollamadas (interno_id, nombre_visitante, relacion, fecha, hora, duracion, enlace, notas)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [interno_id, nombre_visitante, relacion, fecha, hora, duracion || 30, enlace, notas || null]
    );
    res.status(201).json({ id: result.insertId, enlace, message: 'Videollamada programada exitosamente' });
});

app.put('/api/videollamadas/:id/estado', verificarToken, async (req, res) => {
    const { estado } = req.body;
    const estados = ['programada', 'en_curso', 'finalizada', 'cancelada'];
    if (!estados.includes(estado))
        return res.status(400).json({ message: 'Estado inválido' });

    const startedAt = estado === 'en_curso' ? new Date() : null;
    const [result] = await pool.query(
        'UPDATE videollamadas SET estado = ?, started_at = COALESCE(IF(? = "en_curso", NOW(), NULL), started_at) WHERE id = ?',
        [estado, estado, req.params.id]
    );
    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Videollamada no encontrada' });

    const [rows] = await pool.query('SELECT started_at FROM videollamadas WHERE id = ?', [req.params.id]);
    res.json({ message: 'Estado actualizado', started_at: rows[0]?.started_at });
});

app.delete('/api/videollamadas/:id', verificarToken, soloAdmin, async (req, res) => {
    const [result] = await pool.query('DELETE FROM videollamadas WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0)
        return res.status(404).json({ message: 'Videollamada no encontrada' });
    res.json({ message: 'Videollamada eliminada' });
});

// ─── Inicio ──────────────────────────────────────────────────────────────────
inicializarBD()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
            console.log(`📦 Base de datos: MySQL (XAMPP) → sistema_penitenciario`);
        });
    })
    .catch(err => {
        console.error('❌ No se pudo conectar a MySQL:', err.message);
        console.error('💡 Asegúrate de que XAMPP esté corriendo y la BD "sistema_penitenciario" exista.');
        process.exit(1);
    });
