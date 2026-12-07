const pool = require('../config/db');

const ClienteModel = {
    async obtenerTodos() {
        const [rows] = await pool.query(
            'SELECT * FROM clientes ORDER BY id_cliente DESC'
        );
        return rows;
    },
    async crear ({ nombre, apellidoP, apellidoM, telefono, correo_electronico, direccion}) {
        const sql = `
        INSERT INTO clientes (nombre, apellidoP, apellidoM, telefono, correo_electronico, direccion)
        VALUES (?, ?, ?, ?, ?, ?)
        `;
        const [result] = await pool.query(sql, [
            nombre, apellidoP, apellidoM, telefono, correo_electronico, direccion
        ]);
        return result.insertId;
    },

    async eliminar(id) {
        const [result] = await pool.query(
            'DELETE FROM clientes WHERE id_cliente = ?',
            [id]
        );
        return result.affectedRows;
    }
};

module.exports = ClienteModel;