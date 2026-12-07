const pool = require('../config/db');

const CitaModel = {
    async obtenerTodas() {
        const sql = `
            SELECT c.id_cita, c.fecha, c.hora, c.id_estado_cita,
                   ec.descripcion AS estado,
                   m.nombre AS mascota, m.talla, m.observaciones_especiales,
                   CONCAT(cl.nombre, ' ', cl.apellidoP) AS cliente,
                   GROUP_CONCAT(DISTINCT s.nombre SEPARATOR ', ') AS servicios,
                   GROUP_CONCAT(DISTINCT CONCAT(e.nombre, ' ', e.apellidoP) SEPARATOR ', ') AS estilistas,
                   COALESCE(SUM(s.precio), 0) AS total_estimado
            FROM citas c
            INNER JOIN estados_cita ec ON c.id_estado_cita = ec.id_estado_cita
            INNER JOIN mascotas m ON c.id_mascota = m.id_mascota
            INNER JOIN clientes cl ON m.id_cliente = cl.id_cliente
            LEFT JOIN  detalle_cita dc ON c.id_cita = dc.id_cita
            LEFT JOIN servicios s ON dc.id_servicio = s.id_servicio
            LEFT JOIN estilistas e ON dc.id_estilista = e.id_estilista
            GROUP BY c.id_cita, c.fecha, c.hora, c.id_estado_cita, ec.descripcion,
                    m.nombre, m.talla, m.observaciones_especiales, cl.nombre, cl.apellidoP
            ORDER BY c.fecha DESC, c.hora ASC
        `;
        const [rows] = await pool.query(sql);
        return rows;
    },
    async obtenerCatalogos() {
        const [mascotas] = await pool.query(`
            SELECT m.id_mascota, m.nombre, m.talla,
                   CONCAT(c.nombre, ' ', c.apellidoP) AS propietario
            FROM mascotas m
            INNER JOIN clientes c ON m.id_cliente = c.id_cliente
            ORDER BY m.nombre ASC
            `);
            const [servicios] = await pool.query('SELECT * FROM servicios ORDER BY nombre ASC');
            const [estilistas] = await pool.query('SELECT * FROM estilistas ORDER BY nombre ASC');
            const [estados] = await pool.query('SELECT * FROM estados_cita ORDER BY id_estado_cita ASC');

            return { mascotas, servicios, estilistas, estados};
    },
    async verificarDisponibilidadEstilista(id_estilista, fecha, hora) {
        //verificacion si el estilista ya tiene una cita no cancelada en esa misma fecha y hora
        const sql = `
            SELECT COUNT(*) AS ocupadas
            FROM citas c
            INNER JOIN detalle_cita dc ON c.id_cita = dc.id_cita
            INNER JOIN estados_cita ec ON c.id_estado_Cita = ec.id_estado_cita
            WHERE dc.id_estilista = ?
                AND c.fecha = ?
                AND c.hora =?
                AND ec.descripcion <> 'Cancelada'
        `;
        const [[row]] = await pool.query(sql, [id_estilista, fecha, hora]);
        return row.ocupadas === 0;
    },
    async crearCitaConServicios({ fecha, hora, id_mascota, id_estilista, serviciosIds}) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            //obtener ID del estado inicial ('Agendada' o el primerio disponible)
            const [[estadoInicial]] = await connection.query(
                "SELECT id_estado_cita FROM estados_cita WHERE descripcion = 'Agendada' LIMIT 1" 
            );
            const id_estado_cita = estadoInicial ? estadoInicial.id_estado_cita : 1;

            const [resultCita] = await connection.query(
                'INSERT INTO citas (fecha, hora, id_mascota, id_estado_cita) VALUES (?, ?, ?, ?)',
                [fecha, hora, id_mascota, id_estado_cita]
            );
            const id_cita = resultCita.insertId;

            //insertar cada servicio seleccionado en detalle_cita (4FN)
            for (const id_servicio of serviciosIds) {
                await connection.query(
                    'INSERT INTO detalle_cita (id_cita, id_servicio, id_estilista) VALUES (?, ?, ?)',
                    [id_cita, id_servicio, id_estilista]
                );
            }

            await connection.commit();
            return id_cita;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },
    async actualizarEstado(id_cita, id_estado_cita) {
        const [[facturada]] = await pool.query(
            'SELECT COUNT(*) AS total FROM detalle_venta_servicio WHERE id_cita = ?',
            [id_cita]
        );
        if (facturada.total > 0) {
            throw new Error('CITA_FACTURADA');
        }
        const [result] = await pool.query(
            'UPDATE citas SET id_estado_cita = ? WHERE id_cita = ?',
            [id_estado_cita, id_cita]
        );
        return result.affectedRows;
    },
    async eliminarCita(id_cita){
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            await connection.query('DELETE FROM detalle_cita WHERE id_cita = ?', [id_cita]);
            await connection.query('DELETE FROM citas WHERE id_cita = ?', [id_cita]);
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },
    async crearServicio ({ nombre, descripcion, precio, duracion_aproximada}) {
        const sql = `
            INSERT INTO servicios (nombre, descripcion, precio, duracion_aproximada)
            VALUES (?, ?, ?, ?)
        `;
        const [result] = await pool.query(sql, [nombre, descripcion, precio, duracion_aproximada]);
        return result.insertId;
    },
    async crearEstilista ({nombre, apellidoP, apellidoM, telefono, correo_electronico}) {
        const sql = `
            INSERT INTO estilistas (nombre, apellidoP, apellidoM, telefono, correo_electronico)
            VALUES (?, ?, ?, ?, ?)
        `;
        const [result] = await pool.query(sql, [nombre, apellidoP, apellidoM, telefono, correo_electronico]);
        return result.insertId;
    }
};

module.exports = CitaModel;