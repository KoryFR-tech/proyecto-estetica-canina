const pool = require('../config/db');

const MascotaModel = {
    async obtenerTodas(){
        const sql = `
        SELECT m.id_mascota, m.nombre, m.peso, m.talla, m.observaciones_especiales,
               r.nombre_raza, e.nombre_especie,
               CONCAT(c.nombre, ' ', c.apellidoP, ' ', c.apellidoM) AS propietario
        FROM mascotas m
        INNER JOIN razas  r ON m.id_raza = r.id_raza
        INNER JOIN especies e ON r.id_especie = e.id_especie
        INNER JOIN clientes c ON m.id_cliente = c.id_cliente
        ORDER BY m.id_mascota DESC
        `;
        const [rows]  = await pool.query(sql);
        return rows;
    },
    async obtenerRazasConEspecie() {
        const sql = `
            SELECT r.id_raza, r.nombre_raza, e.nombre_especie
            FROM razas r
            INNER JOIN especies e ON r.id_especie = e.id_especie
            ORDER BY e.nombre_especie ASC, r.nombre_raza ASC
        `;
        const [rows] = await pool.query(sql);
        return rows;
    },
    async crear({ nombre, peso, talla, observaciones_especiales, id_raza, id_cliente }) {
        const sql = `
            INSERT INTO mascotas (nombre, peso, talla, observaciones_especiales, id_raza, id_cliente)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const obs = observaciones_especiales && observaciones_especiales.trim() !== ''
        ? observaciones_especiales.trim()
        : 'Ninguna';

        const [result] = await pool.query(sql, [
            nombre, peso, talla, obs, id_raza, id_cliente
        ]);
        return result.insertId;
    },
    async eliminar(id) {
        const [result] = await pool.query(
            'DELETE FROM mascotas WHERE id_mascota = ?',
            [id]
        );
        return result.affectedRows;
    }
};

module.exports = MascotaModel;