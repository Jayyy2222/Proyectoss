// dashboard.js - Lógica del módulo dashboard

let sistemas = {
    internos: [],
    celdas: [],
    personal: [],
    usuarioActual: null
};

document.addEventListener('DOMContentLoaded', async function() {
    if (!auth.isAuthenticated()) {
        window.location.href = '../login/login.html';
        return;
    }

    sistemas.usuarioActual = auth.getCurrentUser();
    document.getElementById('username-display').textContent = sistemas.usuarioActual.nombre;
    document.getElementById('userRole').textContent = sistemas.usuarioActual.role;

    await cargarDatos();

    document.getElementById('dashboardSection').style.display = 'block';

    await actualizarDashboard();

    configurarEventListeners();

    document.getElementById('internoFechaIngreso').valueAsDate = new Date();
});

async function cargarDatos() {
    sistemas.internos = await dataManager.getAllRecords('internos');
    sistemas.celdas  = await dataManager.getAllRecords('celdas');
    sistemas.personal = await dataManager.getAllRecords('personal');
}

function configurarEventListeners() {
    document.getElementById('internoForm').addEventListener('submit', function(e) {
        e.preventDefault();
        registrarInterno();
    });

    document.getElementById('celdaForm').addEventListener('submit', function(e) {
        e.preventDefault();
        registrarCelda();
    });

    document.getElementById('personalForm').addEventListener('submit', function(e) {
        e.preventDefault();
        registrarPersonal();
    });
}

function switchSection(sectionName, linkEl) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById(sectionName).classList.add('active');

    document.querySelectorAll('.menu-link').forEach(link => link.classList.remove('active'));
    if (linkEl) linkEl.classList.add('active');

    switch (sectionName) {
        case 'dashboard':   actualizarDashboard(); break;
        case 'internos':    actualizarTablaInternos(); cargarCeldasEnSelect(); break;
        case 'celdas':      actualizarTablaCeldas(); break;
        case 'personal':    actualizarTablaPersonal(); break;
        case 'reportes':    actualizarReportes(); break;
    }
}

function logout() {
    auth.logout();
    window.location.href = '../login/login.html';
}

// DASHBOARD
async function actualizarDashboard() {
    const stats = await dataManager.getStats();

    document.getElementById('totalInternos').textContent   = stats.totalInternos;
    document.getElementById('celdasOcupadas').textContent  = stats.celdasOcupadas;
    document.getElementById('personalActivo').textContent  = stats.totalPersonal;
    document.getElementById('tasaOcupacion').textContent   = stats.tasaOcupacion + '%';

    const recientes = sistemas.internos.slice(-5).reverse();
    const tbody = document.getElementById('interntsRecentesTable');

    if (recientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#999;">No hay internos registrados</td></tr>';
    } else {
        tbody.innerHTML = recientes.map(i => `
            <tr>
                <td>${i.nombre}</td>
                <td>${i.cedula}</td>
                <td>${i.fechaIngreso}</td>
                <td><span class="badge badge-${i.estado === 'activo' ? 'success' : 'warning'}">${i.estado}</span></td>
            </tr>
        `).join('');
    }
}

// INTERNOS
async function registrarInterno() {
    const nuevo = {
        nombre:        document.getElementById('internoNombre').value,
        cedula:        document.getElementById('internoCedula').value,
        fechaIngreso:  document.getElementById('internoFechaIngreso').value,
        delito:        document.getElementById('internoDelito').value,
        pena:          document.getElementById('internoPena').value,
        celda:         document.getElementById('internoCelda').value,
        estado:        document.getElementById('internoEstado').value,
        observaciones: document.getElementById('internoObservaciones').value
    };

    await dataManager.addRecord('internos', nuevo);
    sistemas.internos = await dataManager.getAllRecords('internos');

    document.getElementById('internoForm').reset();
    document.getElementById('internoFechaIngreso').valueAsDate = new Date();
    mostrarMensajeExito('Interno registrado exitosamente');
    actualizarTablaInternos();
    actualizarDashboard();
}

function actualizarTablaInternos() {
    const tbody = document.getElementById('internosTable');
    if (sistemas.internos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#999;">No hay internos registrados</td></tr>';
        return;
    }

    tbody.innerHTML = sistemas.internos.map(interno => `
        <tr>
            <td>${interno.nombre}</td>
            <td>${interno.cedula}</td>
            <td>${interno.delito}</td>
            <td>${interno.celda}</td>
            <td><span class="badge badge-${interno.estado === 'activo' ? 'success' : 'warning'}">${interno.estado}</span></td>
            <td>
                <button class="btn btn-danger" style="font-size:12px;padding:6px 12px;" onclick="eliminarInterno(${interno.id})">Eliminar</button>
            </td>
        </tr>
    `).join('');
}

async function eliminarInterno(id) {
    if (confirm('¿Está seguro de eliminar este interno?')) {
        await dataManager.deleteRecord('internos', id);
        sistemas.internos = await dataManager.getAllRecords('internos');
        actualizarTablaInternos();
        actualizarDashboard();
    }
}

function cargarCeldasEnSelect() {
    const select = document.getElementById('internoCelda');
    select.innerHTML = '<option value="">Seleccionar celda...</option>';

    sistemas.celdas.forEach(celda => {
        const ocupantes = sistemas.internos.filter(i => i.celda === celda.numero).length;
        if (ocupantes < celda.capacidad) {
            const option = document.createElement('option');
            option.value = celda.numero;
            option.textContent = `${celda.numero} - Bloque ${celda.bloque} (${celda.capacidad - ocupantes} disponibles)`;
            select.appendChild(option);
        }
    });
}

// CELDAS
async function registrarCelda() {
    const nueva = {
        numero:    document.getElementById('celdaNumero').value,
        capacidad: parseInt(document.getElementById('celdaCapacidad').value),
        bloque:    document.getElementById('celdaBloque').value,
        condicion: document.getElementById('celdaCondicion').value,
        ocupadas:  0
    };

    await dataManager.addRecord('celdas', nueva);
    sistemas.celdas = await dataManager.getAllRecords('celdas');

    document.getElementById('celdaForm').reset();
    mostrarMensajeExito('Celda registrada exitosamente');
    actualizarTablaCeldas();
    actualizarDashboard();
}

function actualizarTablaCeldas() {
    const tbody = document.getElementById('celdasTable');
    if (sistemas.celdas.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#999;">No hay celdas registradas</td></tr>';
        return;
    }

    tbody.innerHTML = sistemas.celdas.map(celda => {
        const ocupantes = sistemas.internos.filter(i => i.celda === celda.numero).length;
        const llena = ocupantes >= celda.capacidad;
        return `
            <tr>
                <td>${celda.numero}</td>
                <td>Bloque ${celda.bloque}</td>
                <td>${celda.capacidad}</td>
                <td>${ocupantes}</td>
                <td><span class="badge badge-${celda.condicion === 'buena' ? 'success' : celda.condicion === 'regular' ? 'warning' : 'danger'}">${celda.condicion}</span></td>
                <td><span class="badge badge-${llena ? 'danger' : 'success'}">${llena ? 'Llena' : 'Disponible'}</span></td>
            </tr>
        `;
    }).join('');
}

// PERSONAL
async function registrarPersonal() {
    const nuevo = {
        nombre:   document.getElementById('personalNombre').value,
        cedula:   document.getElementById('personalCedula').value,
        cargo:    document.getElementById('personalCargo').value,
        email:    document.getElementById('personalEmail').value,
        telefono: document.getElementById('personalTelefono').value,
        estado:   'activo'
    };

    await dataManager.addRecord('personal', nuevo);
    sistemas.personal = await dataManager.getAllRecords('personal');

    document.getElementById('personalForm').reset();
    mostrarMensajeExito('Personal registrado exitosamente');
    actualizarTablaPersonal();
    actualizarDashboard();
}

function actualizarTablaPersonal() {
    const tbody = document.getElementById('personalTable');
    if (sistemas.personal.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#999;">No hay personal registrado</td></tr>';
        return;
    }

    tbody.innerHTML = sistemas.personal.map(p => `
        <tr>
            <td>${p.nombre}</td>
            <td>${p.cargo}</td>
            <td>${p.email}</td>
            <td>${p.telefono}</td>
            <td><span class="badge badge-success">${p.estado}</span></td>
        </tr>
    `).join('');
}

// REPORTES
async function actualizarReportes() {
    const stats = await dataManager.getStats();

    document.getElementById('reporteTotalInternos').textContent   = stats.totalInternos;
    document.getElementById('reporteTotalCeldas').textContent     = stats.totalCeldas;
    document.getElementById('reporteTotalPersonal').textContent   = stats.totalPersonal;
    document.getElementById('reporteTasaOcupacion').textContent   = stats.tasaOcupacion + '%';
}

async function generarReporteInternos() {
    const data = await dataManager.exportData();
    descargarJSON(data.internos, 'reporte_internos.json');
}

async function generarReporteCeldas() {
    const data = await dataManager.exportData();
    descargarJSON(data.celdas, 'reporte_celdas.json');
}

async function generarReportePersonal() {
    const data = await dataManager.exportData();
    descargarJSON(data.personal, 'reporte_personal.json');
}

function descargarJSON(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// CONFIGURACIÓN
async function exportarDatos() {
    const data = await dataManager.exportData();
    descargarJSON(data, 'backup_sistema_penitenciario.json');
    mostrarMensajeExito('Datos exportados exitosamente');
}

async function limpiarDatos() {
    if (confirm('¿Está seguro de limpiar todos los datos? Esta acción no se puede deshacer.')) {
        await dataManager.clearAllData();
        sistemas.internos  = [];
        sistemas.celdas    = [];
        sistemas.personal  = [];
        actualizarDashboard();
        actualizarTablaInternos();
        actualizarTablaCeldas();
        actualizarTablaPersonal();
        actualizarReportes();
        mostrarMensajeExito('Datos limpiados exitosamente');
    }
}

// UTILIDADES
function mostrarMensajeExito(mensaje) {
    const msgDiv = document.getElementById('successMessage');
    msgDiv.textContent = mensaje;
    msgDiv.classList.add('show');
    setTimeout(() => msgDiv.classList.remove('show'), 3000);
}
