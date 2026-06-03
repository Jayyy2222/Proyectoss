// data.js - Módulo de gestión de datos (localStorage + API)

class DataManager {
    constructor() {
        this.storageKeys = {
            internos: 'sistema_internos',
            celdas: 'sistema_celdas',
            personal: 'sistema_personal'
        };
        this.useAPI = false;
    }

    // Verificar si usar API
    async checkAPI() {
        this.useAPI = auth.useAPI;
    }

    // Obtener datos (API o localStorage)
    async getData(type) {
        await this.checkAPI();

        if (this.useAPI) {
            try {
                const data = await auth.apiCall(`/${type}`);
                if (Array.isArray(data)) return data;
                // API devolvió error en vez de array
                console.warn(`API /${type} devolvió:`, data);
            } catch (error) {
                console.error(`Error obteniendo ${type} de API:`, error);
            }
            return [];
        }

        // Usar localStorage
        const data = localStorage.getItem(this.storageKeys[type]);
        return data ? JSON.parse(data) : [];
    }

    // Guardar datos (API o localStorage)
    async saveData(type, data) {
        await this.checkAPI();

        if (this.useAPI) {
            // Para API, los datos se guardan individualmente
            return;
        }

        // Usar localStorage
        localStorage.setItem(this.storageKeys[type], JSON.stringify(data));
    }

    // Agregar registro
    async addRecord(type, record) {
        await this.checkAPI();

        if (this.useAPI) {
            try {
                const result = await auth.apiCall(`/${type}`, {
                    method: 'POST',
                    body: JSON.stringify(record)
                });
                return result;
            } catch (error) {
                console.error(`Error agregando ${type} a API:`, error);
                // Fall back to localStorage
            }
        }

        // Usar localStorage
        const data = await this.getData(type);
        record.id = Date.now(); // ID único
        data.push(record);
        await this.saveData(type, data);
        return record;
    }

    // Actualizar registro
    async updateRecord(type, id, updates) {
        await this.checkAPI();

        if (this.useAPI) {
            // Implementar si es necesario
            return null;
        }

        // Usar localStorage
        const data = await this.getData(type);
        const index = data.findIndex(item => item.id === id);
        if (index !== -1) {
            data[index] = { ...data[index], ...updates };
            await this.saveData(type, data);
            return data[index];
        }
        return null;
    }

    // Eliminar registro
    async deleteRecord(type, id) {
        await this.checkAPI();

        if (this.useAPI) {
            try {
                await auth.apiCall(`/${type}/${id}`, {
                    method: 'DELETE'
                });
                return true;
            } catch (error) {
                console.error(`Error eliminando ${type} de API:`, error);
                return false;
            }
        }

        // Usar localStorage
        const data = await this.getData(type);
        const filtered = data.filter(item => item.id !== id);
        await this.saveData(type, filtered);
        return filtered.length < data.length; // true si se eliminó
    }

    // Obtener registro por ID
    async getRecordById(type, id) {
        const data = await this.getData(type);
        return data.find(item => item.id === id) || null;
    }

    // Obtener todos los registros
    async getAllRecords(type) {
        return await this.getData(type);
    }

    // Buscar registros
    async searchRecords(type, query) {
        const data = await this.getData(type);
        const lowerQuery = query.toLowerCase();
        return data.filter(item =>
            Object.values(item).some(value =>
                String(value).toLowerCase().includes(lowerQuery)
            )
        );
    }

    // Limpiar todos los datos
    async clearAllData() {
        if (this.useAPI) {
            // No implementar para API por seguridad
            return;
        }

        Object.values(this.storageKeys).forEach(key => {
            localStorage.removeItem(key);
        });
    }

    // Exportar datos
    async exportData() {
        const data = {};
        for (const type of Object.keys(this.storageKeys)) {
            data[type] = await this.getData(type);
        }
        return data;
    }

    // Importar datos
    async importData(data) {
        for (const type of Object.keys(data)) {
            if (this.storageKeys[type]) {
                await this.saveData(type, data[type]);
            }
        }
    }

    // Estadísticas
    async getStats() {
        await this.checkAPI();

        if (this.useAPI) {
            try {
                const stats = await auth.apiCall('/dashboard/stats');
                return stats;
            } catch (error) {
                console.error('Error obteniendo estadísticas de API:', error);
                // Fall back to local calculation
            }
        }

        // Calcular desde localStorage
        const internos = await this.getData('internos');
        const celdas = await this.getData('celdas');
        const personal = await this.getData('personal');

        const totalInternos = internos.length;
        const totalCeldas = celdas.length;
        const totalPersonal = personal.length;

        const celdasOcupadas = celdas.filter(celda => {
            const ocupantes = internos.filter(interno => interno.celda === celda.numero).length;
            return ocupantes > 0;
        }).length;

        const tasaOcupacion = totalCeldas > 0 ? Math.round((celdasOcupadas / totalCeldas) * 100) : 0;

        return {
            totalInternos,
            celdasOcupadas,
            totalPersonal,
            tasaOcupacion,
            totalCeldas
        };
    }

    // Obtener internos recientes
    async getInternosRecientes() {
        await this.checkAPI();

        if (this.useAPI) {
            try {
                return await auth.apiCall('/internos/recientes');
            } catch (error) {
                console.error('Error obteniendo internos recientes de API:', error);
            }
        }

        // Desde localStorage
        const internos = await this.getData('internos');
        return internos.slice(-5).reverse();
    }
}

// Instancia global
const dataManager = new DataManager();