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

    aplicarPermisos();
    cargarTema();
    await cargarDatos();

    document.getElementById('dashboardSection').style.display = 'block';

    await actualizarDashboard();

    configurarEventListeners();

    document.getElementById('internoFechaIngreso').valueAsDate = new Date();
});

async function cargarDatos() {
    sistemas.internos = await dataManager.getAllRecords('internos');
    sistemas.celdas   = await dataManager.getAllRecords('celdas');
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

    document.getElementById('videollamadaForm').addEventListener('submit', function(e) {
        e.preventDefault();
        programarVideollamada();
    });
}

// ─── Permisos por rol ────────────────────────────────────────────────────────
function aplicarPermisos() {
    const esAdmin = sistemas.usuarioActual?.role === 'Admin';
    document.querySelectorAll('.solo-admin').forEach(el => {
        el.style.display = esAdmin ? '' : 'none';
    });
}

// ─── Tema claro / oscuro ─────────────────────────────────────────────────────
function cargarTema() {
    const tema = localStorage.getItem('tema') || 'claro';
    if (tema === 'oscuro') {
        document.body.classList.add('dark');
        document.getElementById('themeToggle').textContent = '☀️ Modo claro';
    }
}

function toggleTheme() {
    const esDark = document.body.classList.toggle('dark');
    localStorage.setItem('tema', esDark ? 'oscuro' : 'claro');
    document.getElementById('themeToggle').textContent = esDark ? '☀️ Modo claro' : '🌙 Modo oscuro';
}

// ─── Navegación ──────────────────────────────────────────────────────────────
function switchSection(sectionName, linkEl) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById(sectionName).classList.add('active');

    document.querySelectorAll('.menu-link').forEach(link => link.classList.remove('active'));
    if (linkEl) linkEl.classList.add('active');

    switch (sectionName) {
        case 'dashboard':      actualizarDashboard(); break;
        case 'internos':       actualizarTablaInternos(); cargarCeldasEnSelect(); break;
        case 'celdas':         actualizarTablaCeldas(); break;
        case 'personal':       actualizarTablaPersonal(); break;
        case 'videollamadas':  cargarVideollamadas(); break;
        case 'reportes':       actualizarReportes(); break;
    }
}

function logout() {
    auth.logout();
    window.location.href = '../login/login.html';
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
async function actualizarDashboard() {
    const stats = await dataManager.getStats();

    document.getElementById('totalInternos').textContent  = stats.totalInternos;
    document.getElementById('celdasOcupadas').textContent = stats.celdasOcupadas;
    document.getElementById('personalActivo').textContent = stats.totalPersonal;
    document.getElementById('tasaOcupacion').textContent  = stats.tasaOcupacion + '%';

    const recientes = sistemas.internos.slice(0, 5);
    const tbody = document.getElementById('interntsRecentesTable');

    if (recientes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#999;">No hay internos registrados</td></tr>';
    } else {
        tbody.innerHTML = recientes.map(i => `
            <tr class="fila-interno" onclick="verDetalleInterno('${i.id}')">
                <td>
                    <div class="interno-cell">
                        ${avatarHtml(i.foto, 40)}
                        <div class="interno-cell-info">
                            <span class="interno-cell-nombre">${i.nombre}</span>
                            ${i.alias ? `<span class="interno-cell-alias">"${i.alias}"</span>` : ''}
                        </div>
                    </div>
                </td>
                <td>${i.cedula}</td>
                <td>${i.fechaIngreso || i.fecha_ingreso || ''}</td>
                <td><span class="badge badge-${i.estado === 'activo' ? 'success' : 'warning'}">${i.estado}</span></td>
            </tr>
        `).join('');
    }
}

// ─── Internos ────────────────────────────────────────────────────────────────
function previewFoto(input) {
    if (input.files && input.files[0]) mostrarPreviewFoto(input.files[0]);
}

function handleFotoDrop(event) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
        document.getElementById('internoFoto').files; // reference only
        mostrarPreviewFoto(file);
        // Asignar el archivo al input via DataTransfer
        const dt = new DataTransfer();
        dt.items.add(file);
        document.getElementById('internoFoto').files = dt.files;
    }
}

async function mostrarPreviewFoto(file) {
    const base64 = await comprimirImagen(file);
    const img = document.getElementById('fotoPreviewImg');
    const placeholder = document.getElementById('fotoPlaceholder');
    const removeBtn = document.getElementById('fotoRemoveBtn');
    const area = document.getElementById('fotoUploadArea');

    img.src = base64;
    img.style.display = 'block';
    placeholder.style.display = 'none';
    removeBtn.style.display = 'flex';
    area.classList.add('has-foto');
}

function removerFoto(event) {
    event.stopPropagation();
    const img = document.getElementById('fotoPreviewImg');
    const placeholder = document.getElementById('fotoPlaceholder');
    const removeBtn = document.getElementById('fotoRemoveBtn');
    const area = document.getElementById('fotoUploadArea');
    const input = document.getElementById('internoFoto');

    img.src = '';
    img.style.display = 'none';
    placeholder.style.display = 'flex';
    removeBtn.style.display = 'none';
    area.classList.remove('has-foto');
    input.value = '';
}

function resetFotoUpload() {
    removerFoto({ stopPropagation: () => {} });
}

function leerFotoComoBase64(fileInput) {
    if (!fileInput.files || !fileInput.files[0]) return Promise.resolve(null);
    return comprimirImagen(fileInput.files[0]);
}

function comprimirImagen(file) {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = e => {
            const img = new Image();
            img.onload = () => {
                const MAX = 500;
                const ratio = Math.min(MAX / img.width, MAX / img.height, 1);
                const canvas = document.createElement('canvas');
                canvas.width  = Math.round(img.width  * ratio);
                canvas.height = Math.round(img.height * ratio);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.75));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

async function registrarInterno() {
    const foto = await leerFotoComoBase64(document.getElementById('internoFoto'));

    const nuevo = {
        nombre:        document.getElementById('internoNombre').value,
        alias:         document.getElementById('internoAlias').value || null,
        cedula:        document.getElementById('internoCedula').value,
        foto:          foto,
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
    resetFotoUpload();
    document.getElementById('internoFechaIngreso').valueAsDate = new Date();
    mostrarMensajeExito('Interno registrado exitosamente');
    actualizarTablaInternos();
    actualizarDashboard();
}

function verDetalleInterno(id) {
    const interno = sistemas.internos.find(i => String(i.id) === String(id));
    if (!interno) return;

    document.getElementById('detalleNombre').textContent      = interno.nombre;
    document.getElementById('detalleAlias').textContent       = interno.alias ? `"${interno.alias}"` : '';
    document.getElementById('detalleId').textContent          = interno.id;
    document.getElementById('detalleCedula').textContent      = interno.cedula;
    document.getElementById('detalleFechaIngreso').textContent= interno.fechaIngreso || interno.fecha_ingreso || '—';
    document.getElementById('detalleDelito').textContent      = interno.delito;
    document.getElementById('detallePena').textContent        = interno.pena ? `${interno.pena} años de condena` : '—';
    document.getElementById('detalleCelda').textContent       = interno.celda || 'Sin asignar';
    document.getElementById('detalleEstadoTexto').textContent = interno.estado;
    document.getElementById('detalleObservaciones').textContent = interno.observaciones || 'Sin observaciones';

    const badge = document.getElementById('detalleEstadoBadge');
    badge.textContent = interno.estado;
    badge.className = `badge badge-${interno.estado === 'activo' ? 'success' : 'warning'}`;

    const wrap = document.getElementById('detalleFotoWrap');
    if (interno.foto) {
        wrap.innerHTML = `<img src="${interno.foto}" class="detalle-foto-img" alt="Foto">`;
    } else {
        wrap.innerHTML = `<div class="detalle-foto-placeholder">👤</div>`;
    }

    document.getElementById('modalDetalle').classList.add('show');
}

function cerrarDetalle(event) {
    if (!event || event.target === document.getElementById('modalDetalle')) {
        document.getElementById('modalDetalle').classList.remove('show');
    }
}

function actualizarTablaInternos() {
    const tbody = document.getElementById('internosTable');
    if (sistemas.internos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#999;">No hay internos registrados</td></tr>';
        return;
    }

    const esAdmin = sistemas.usuarioActual?.role === 'Admin';
    tbody.innerHTML = sistemas.internos.map(interno => `
        <tr class="fila-interno" onclick="verDetalleInterno('${interno.id}')">
            <td>
                <div class="interno-cell">
                    ${avatarHtml(interno.foto, 52)}
                    <div class="interno-cell-info">
                        <span class="interno-cell-nombre">${interno.nombre}</span>
                        ${interno.alias ? `<span class="interno-cell-alias">"${interno.alias}"</span>` : ''}
                    </div>
                </div>
            </td>
            <td>${interno.cedula}</td>
            <td>${interno.delito}</td>
            <td>${interno.celda || '—'}</td>
            <td><span class="badge badge-${interno.estado === 'activo' ? 'success' : 'warning'}">${interno.estado}</span></td>
            <td onclick="event.stopPropagation()">
                ${esAdmin ? `<button class="btn btn-danger" style="font-size:12px;padding:6px 12px;" onclick="eliminarInterno('${interno.id}')">Eliminar</button>` : '—'}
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

// ─── Celdas ──────────────────────────────────────────────────────────────────
async function registrarCelda() {
    const nueva = {
        numero:    document.getElementById('celdaNumero').value,
        capacidad: parseInt(document.getElementById('celdaCapacidad').value),
        bloque:    document.getElementById('celdaBloque').value,
        condicion: document.getElementById('celdaCondicion').value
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

// ─── Personal ────────────────────────────────────────────────────────────────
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

// ─── Videollamadas ───────────────────────────────────────────────────────────
const VL_ESTADOS = {
    programada:  { label: 'Programada',  badge: 'primary' },
    en_curso:    { label: 'En curso',    badge: 'success' },
    finalizada:  { label: 'Finalizada',  badge: 'warning' },
    cancelada:   { label: 'Cancelada',   badge: 'danger'  }
};

let vlTimers = {};

async function cargarVideollamadas() {
    cargarInternosEnVL();
    try {
        const lista = await auth.apiCall('/videollamadas');
        if (!Array.isArray(lista)) {
            console.warn('videollamadas respondió:', lista);
            mostrarMensajeError(lista?.message || 'Error al cargar videollamadas');
            renderizarVideollamadas([]);
            return;
        }
        renderizarVideollamadas(lista);
    } catch(e) {
        console.error('cargarVideollamadas:', e);
        mostrarMensajeError('No se pudo conectar con el servidor');
        renderizarVideollamadas([]);
    }
}

function cargarInternosEnVL() {
    const select = document.getElementById('vlInterno');
    select.innerHTML = '<option value="">Seleccionar interno...</option>';
    sistemas.internos.forEach(i => {
        const opt = document.createElement('option');
        opt.value = i.id;
        opt.textContent = `${i.nombre}${i.alias ? ` (${i.alias})` : ''} — ${i.cedula}`;
        select.appendChild(opt);
    });
}

async function programarVideollamada() {
    const btn = document.querySelector('#videollamadaForm button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Programando...';

    const body = {
        interno_id:       document.getElementById('vlInterno').value,
        nombre_visitante: document.getElementById('vlVisitante').value,
        relacion:         document.getElementById('vlRelacion').value,
        fecha:            document.getElementById('vlFecha').value,
        hora:             document.getElementById('vlHora').value,
        duracion:         document.getElementById('vlDuracion').value,
        notas:            document.getElementById('vlNotas').value
    };

    const result = await auth.apiCall('/videollamadas', { method: 'POST', body: JSON.stringify(body) });

    btn.disabled = false;
    btn.textContent = '📅 Programar Llamada';

    if (result && result.id) {
        document.getElementById('videollamadaForm').reset();
        mostrarMensajeExito('Videollamada programada exitosamente');
        cargarVideollamadas();
    } else {
        mostrarMensajeError(result?.message || 'Error al programar. Verifica que el servidor esté corriendo.');
    }
}

async function cambiarEstadoVL(id, estado) {
    await auth.apiCall(`/videollamadas/${id}/estado`, {
        method: 'PUT',
        body: JSON.stringify({ estado })
    });
    limpiarContadores();
    cargarVideollamadas();
}

async function eliminarVideollamada(id) {
    if (confirm('¿Eliminar esta videollamada?')) {
        await auth.apiCall(`/videollamadas/${id}`, { method: 'DELETE' });
        cargarVideollamadas();
    }
}

function limpiarContadores() {
    Object.values(vlTimers).forEach(clearInterval);
    vlTimers = {};
}

function iniciarContador(id, startedAt) {
    if (vlTimers[id]) clearInterval(vlTimers[id]);
    const inicio = startedAt ? new Date(startedAt).getTime() : Date.now();

    const tick = () => {
        const el = document.getElementById(`vl-timer-${id}`);
        if (!el) { clearInterval(vlTimers[id]); delete vlTimers[id]; return; }
        const seg = Math.floor((Date.now() - inicio) / 1000);
        const h = Math.floor(seg / 3600);
        const m = Math.floor((seg % 3600) / 60);
        const s = seg % 60;
        el.textContent = h > 0
            ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
            : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    };
    tick();
    vlTimers[id] = setInterval(tick, 1000);
}

function renderizarVideollamadas(lista) {
    limpiarContadores();
    const esAdmin = sistemas.usuarioActual?.role === 'Admin';
    const container = document.getElementById('vlLista');

    if (!lista.length) {
        container.innerHTML = '<p style="text-align:center;color:#9ca3af;padding:20px 0;">No hay videollamadas programadas</p>';
        return;
    }

    try { container.innerHTML = lista.map(vl => {
        const estadoInfo = VL_ESTADOS[vl.estado] || VL_ESTADOS.programada;
        // fecha viene como 'YYYY-MM-DD' gracias al DATE_FORMAT del backend
        const fecha = vl.fecha || '—';
        // hora viene como 'HH:mm' gracias al TIME_FORMAT del backend
        const hora = vl.hora || '—';

        const accionesBotones = [];
        if (vl.estado === 'programada') {
            accionesBotones.push(`<button class="vl-btn vl-btn-start" onclick="cambiarEstadoVL(${vl.id},'en_curso')">▶ Iniciar</button>`);
            accionesBotones.push(`<button class="vl-btn vl-btn-cancel" onclick="cambiarEstadoVL(${vl.id},'cancelada')">Cancelar</button>`);
        }
        if (vl.estado === 'en_curso') {
            accionesBotones.push(`<a class="vl-btn vl-btn-join" href="${vl.enlace}" target="_blank">📹 Unirse</a>`);
            accionesBotones.push(`<button class="vl-btn vl-btn-end" onclick="cambiarEstadoVL(${vl.id},'finalizada')">■ Finalizar</button>`);
        }
        if (esAdmin && (vl.estado === 'finalizada' || vl.estado === 'cancelada')) {
            accionesBotones.push(`<button class="vl-btn vl-btn-delete" onclick="eliminarVideollamada(${vl.id})">🗑 Eliminar</button>`);
        }

        const contadorHtml = vl.estado === 'en_curso'
            ? `<div class="vl-info-row vl-contador-row">
                   <span class="vl-icon">⏱</span>
                   <span class="vl-contador-label">En llamada:</span>
                   <span class="vl-contador" id="vl-timer-${vl.id}">00:00</span>
               </div>`
            : '';

        return `
        <div class="vl-card vl-estado-${vl.estado}">
            <div class="vl-card-header">
                <div class="vl-card-titulo">
                    <span class="vl-interno-nombre">${vl.interno_nombre || 'Interno'}</span>
                    <span class="vl-cedula">${vl.interno_cedula || ''}</span>
                </div>
                <span class="badge badge-${estadoInfo.badge}">${estadoInfo.label}</span>
            </div>
            <div class="vl-card-body">
                <div class="vl-info-row">
                    <span class="vl-icon">👤</span>
                    <span><strong>${vl.nombre_visitante}</strong> <span class="vl-relacion">(${vl.relacion})</span></span>
                </div>
                <div class="vl-info-row">
                    <span class="vl-icon">📅</span>
                    <span>${fecha} · ${hora} · ${vl.duracion} min</span>
                </div>
                ${contadorHtml}
                ${vl.notas ? `<div class="vl-info-row"><span class="vl-icon">📝</span><span class="vl-notas">${vl.notas}</span></div>` : ''}
                ${vl.estado === 'programada' || vl.estado === 'en_curso'
                    ? `<div class="vl-info-row"><span class="vl-icon">🔗</span><a href="${vl.enlace}" target="_blank" class="vl-link">Ver enlace</a></div>`
                    : ''}
            </div>
            ${accionesBotones.length ? `<div class="vl-card-footer">${accionesBotones.join('')}</div>` : ''}
        </div>`;
    }).join('');

    // Iniciar contadores para llamadas en curso
    lista.filter(vl => vl.estado === 'en_curso')
         .forEach(vl => iniciarContador(vl.id, vl.started_at));
    } catch(e) { console.error('renderizarVideollamadas:', e); }
}

// ─── Reportes ────────────────────────────────────────────────────────────────
async function actualizarReportes() {
    const stats = await dataManager.getStats();

    document.getElementById('reporteTotalInternos').textContent  = stats.totalInternos;
    document.getElementById('reporteTotalCeldas').textContent    = stats.totalCeldas;
    document.getElementById('reporteTotalPersonal').textContent  = stats.totalPersonal;
    document.getElementById('reporteTasaOcupacion').textContent  = stats.tasaOcupacion + '%';
}

function cabeceraPDF(doc, titulo) {
    const ancho = doc.internal.pageSize.getWidth();

    // Franja azul superior
    doc.setFillColor(11, 31, 58);
    doc.rect(0, 0, ancho, 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    doc.text('SGEP — Sistema de Gestión Penitenciario', 14, 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Bolivia  •  Sistema Penitenciario', 14, 21);

    // Título del reporte
    doc.setTextColor(11, 31, 58);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(titulo, 14, 40);

    // Fecha y total
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100);
    doc.text(`Generado: ${new Date().toLocaleString('es-BO')}`, 14, 48);

    return 54; // Y donde empieza la tabla
}

function pieDePagePDF(doc) {
    const total = doc.internal.getNumberOfPages();
    const ancho = doc.internal.pageSize.getWidth();
    const alto  = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= total; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(160);
        doc.text(`Página ${i} de ${total}`, ancho - 14, alto - 8, { align: 'right' });
        doc.text('SGEP Confidencial', 14, alto - 8);
    }
}

async function generarReporteInternos() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    const startY = cabeceraPDF(doc, 'Reporte de Internos');

    // Total
    doc.setFontSize(8.5);
    doc.setTextColor(60);
    doc.setFont('helvetica', 'normal');
    doc.text(`Total de internos: ${sistemas.internos.length}`, 14, startY - 2);

    const filas = sistemas.internos.map(i => [
        '',  // foto — dibujada en didDrawCell
        i.nombre || '',
        i.alias  || '—',
        i.cedula || '',
        i.delito || '',
        (i.pena  || '—') + (i.pena ? ' años' : ''),
        i.celda  || '—',
        i.estado || '',
        i.fechaIngreso || i.fecha_ingreso || '—'
    ]);

    doc.autoTable({
        head: [['Foto', 'Nombre', 'Alias', 'Cédula', 'Delito', 'Pena', 'Celda', 'Estado', 'Ingreso']],
        body: filas,
        startY,
        styles:          { fontSize: 8, cellPadding: 3, minCellHeight: 18, valign: 'middle' },
        headStyles:      { fillColor: [11, 31, 58], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
        alternateRowStyles: { fillColor: [245, 248, 252] },
        columnStyles: {
            0: { cellWidth: 18, halign: 'center' },
            1: { cellWidth: 42 },
            2: { cellWidth: 28 },
            3: { cellWidth: 26 },
            4: { cellWidth: 48 },
            5: { cellWidth: 18, halign: 'center' },
            6: { cellWidth: 16, halign: 'center' },
            7: { cellWidth: 20, halign: 'center' },
            8: { cellWidth: 24, halign: 'center' }
        },
        didDrawCell: (data) => {
            if (data.column.index === 0 && data.section === 'body') {
                const interno = sistemas.internos[data.row.index];
                if (interno?.foto) {
                    try {
                        const tam = 13;
                        doc.addImage(
                            interno.foto, 'JPEG',
                            data.cell.x + (data.cell.width  - tam) / 2,
                            data.cell.y + (data.cell.height - tam) / 2,
                            tam, tam
                        );
                    } catch(e) { /* foto inválida, mostrar vacío */ }
                }
            }
        }
    });

    pieDePagePDF(doc);
    doc.save(`reporte_internos_${new Date().toISOString().slice(0,10)}.pdf`);
}

async function generarReporteCeldas() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    const startY = cabeceraPDF(doc, 'Reporte de Celdas');

    const filas = sistemas.celdas.map(c => {
        const ocupantes = sistemas.internos.filter(i => i.celda === c.numero).length;
        return [
            c.numero    || '',
            'Bloque ' + (c.bloque || ''),
            c.capacidad ?? '—',
            ocupantes,
            c.condicion || '—',
            ocupantes >= c.capacidad ? 'Llena' : 'Disponible'
        ];
    });

    doc.autoTable({
        head: [['N° Celda', 'Bloque', 'Capacidad', 'Ocupadas', 'Condición', 'Estado']],
        body: filas,
        startY,
        styles:     { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [11, 31, 58], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [245, 248, 252] }
    });

    pieDePagePDF(doc);
    doc.save(`reporte_celdas_${new Date().toISOString().slice(0,10)}.pdf`);
}

async function generarReportePersonal() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    const startY = cabeceraPDF(doc, 'Reporte de Personal');

    const filas = sistemas.personal.map(p => [
        p.nombre   || '',
        p.cedula   || '',
        p.cargo    || '',
        p.email    || '',
        p.telefono || '',
        p.estado   || ''
    ]);

    doc.autoTable({
        head: [['Nombre', 'Cédula', 'Cargo', 'Email', 'Teléfono', 'Estado']],
        body: filas,
        startY,
        styles:     { fontSize: 9, cellPadding: 4 },
        headStyles: { fillColor: [11, 31, 58], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [245, 248, 252] }
    });

    pieDePagePDF(doc);
    doc.save(`reporte_personal_${new Date().toISOString().slice(0,10)}.pdf`);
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

// ─── Configuración ───────────────────────────────────────────────────────────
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

// ─── Utilidades ──────────────────────────────────────────────────────────────
function avatarHtml(foto, size) {
    if (foto) {
        return `<img src="${foto}" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;display:block;" alt="foto">`;
    }
    return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:var(--avatar-bg);display:flex;align-items:center;justify-content:center;font-size:${Math.round(size*0.45)}px;">👤</div>`;
}

function mostrarMensajeExito(mensaje) {
    const msgDiv = document.getElementById('successMessage');
    msgDiv.className = 'success-message show';
    msgDiv.textContent = mensaje;
    setTimeout(() => msgDiv.classList.remove('show'), 3000);
}

function mostrarMensajeError(mensaje) {
    const msgDiv = document.getElementById('successMessage');
    msgDiv.className = 'success-message error-message show';
    msgDiv.textContent = '⚠ ' + mensaje;
    setTimeout(() => msgDiv.classList.remove('show'), 4000);
}
