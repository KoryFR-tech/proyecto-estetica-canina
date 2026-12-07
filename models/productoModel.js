const pool = require('../config/db');

const ProductoModel = {
    async obtenerTodos() {
        const sql = `
            SELECT p.id_producto, p.nombre, p.descripcion, p.precio, p.existencias,
                    p.id_categoria, c.nombre_categoria AS categoria,
                    p.id_proveedor, pr.nombre_empresa AS proveedor
            FROM productos p
            INNER JOIN categorias c ON p.id_categoria = c.id_categoria
            INNER JOIN proveedores pr ON p.id_proveedor = pr.id_proveedor
            ORDER BY p.id_producto DESC
        `;
        const [rows] = await pool.query(sql);
        return rows;
    },
    async obtenerCatalogos() {
        const [categorias] =  await pool.query(
            'SELECT * FROM categorias ORDER BY nombre_categoria ASC'
        );
        const [proveedores] = await pool.query(
            'SELECT * FROM proveedores ORDER BY nombre_empresa ASC'
        );
        return { categorias, proveedores };
    },
    async crearProducto ({ nombre, descripcion, precio, existencias, id_categoria, id_proveedor}) {
        const sql = `
            INSERT INTO productos (nombre, descripcion, precio, existencias, id_categoria, id_proveedor)
            VALUES (?, ?, ?, ?, ?, ?)
        `;
        const [result] = await pool.query(sql, [
            nombre, descripcion, precio, existencias, id_categoria, id_proveedor
        ]);
        return result.insertId;
    },
    async sumarExistencias(id_producto, cantidad) {
        const [result] = await pool.query(
            'UPDATE productos SET existencias = existencias + ? WHERE id_producto = ?',
            [cantidad, id_producto]
        );
        return result.affectedRows;
    },
    async eliminarProducto(id_producto) {
        const [result] = await pool.query (
            'DELETE FROM productos WHERE id_producto = ?',
            [id_producto]
        );
        return result.affectedRows;
    },
    async crearCategoria(nombre_categoria) {
        const [result] = await pool.query(
            'INSERT INTO categorias (nombre_categoria) VALUES (?)',
            [nombre_categoria]
        );
        return result.insertId;
    },
    async crearProveedor({ nombre_empresa, nombre_contacto, telefono, correo_electronico, direccion}) {
        const sql = `
            INSERT INTO proveedores (nombre_empresa, nombre_contacto, telefono, correo_electronico, direccion)
            VALUES (?, ?, ?, ?, ?)
        `;
        const [result] = await pool.query(sql, [
            nombre_empresa, nombre_contacto, telefono, correo_electronico, direccion
        ]);
        return result.insertId;
    },
    async eliminarProveedor(id_proveedor) {
        const [result] = await pool.query(
            'DELETE FROM proveedores WHERE id_proveedor =?',
            [id_proveedor]
        );
        return result.affectedRows;
    }
};

module.exports = ProductoModel;