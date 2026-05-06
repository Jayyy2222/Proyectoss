// Configuración de base de datos MySQL/XAMPP
// Copia este archivo como config.js y modifica los valores según tu configuración

const dbConfig = {
    host: 'localhost',           // Host de MySQL (normalmente localhost)
    user: 'root',               // Usuario de MySQL (root por defecto en XAMPP)
    password: '',               // Contraseña (vacía por defecto en XAMPP)
    database: 'sistema_penitenciario', // Nombre de la base de datos
    waitForConnections: true,   // Esperar conexiones si el pool está lleno
    connectionLimit: 10,        // Máximo número de conexiones
    queueLimit: 0               // Cola ilimitada
};

module.exports = dbConfig;