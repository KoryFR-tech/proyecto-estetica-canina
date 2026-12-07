const pool = require('../config/db');

const VentaModel = {
  async obtenerDatosPOS() {
    const [clientes] = await pool.query(
      'SELECT id_cliente, nombre, apellidoP, apellidoM, telefono FROM clientes ORDER BY nombre ASC'
    );

    const [citasPendientes] = await pool.query(`
      SELECT c.id_cita, c.fecha, c.hora,
             m.id_cliente,
             m.nombre AS mascota,
             CONCAT(cl.nombre, ' ', cl.apellidoP) AS cliente,
             GROUP_CONCAT(DISTINCT s.nombre SEPARATOR ', ') AS servicios,
             COALESCE(SUM(s.precio), 0) AS total_cita
      FROM citas c
      INNER JOIN estados_cita ec ON c.id_estado_cita = ec.id_estado_cita
      INNER JOIN mascotas m ON c.id_mascota = m.id_mascota
      INNER JOIN clientes cl ON m.id_cliente = cl.id_cliente
      INNER JOIN detalle_cita dc ON c.id_cita = dc.id_cita
      INNER JOIN servicios s ON dc.id_servicio = s.id_servicio
      LEFT JOIN detalle_venta_servicio dvs ON c.id_cita = dvs.id_cita
      WHERE ec.descripcion = 'Completada'
        AND dvs.id_cita IS NULL
      GROUP BY c.id_cita, c.fecha, c.hora, m.id_cliente, m.nombre, cl.nombre, cl.apellidoP
      ORDER BY c.fecha ASC, c.hora ASC
    `);

    const [productos] = await pool.query(`
      SELECT p.id_producto, p.nombre, p.precio, p.existencias, c.nombre_categoria AS categoria
      FROM productos p
      INNER JOIN categorias c ON p.id_categoria = c.id_categoria
      WHERE p.existencias > 0
      ORDER BY p.nombre ASC
    `);

    const [metodosPago] = await pool.query(
      'SELECT * FROM metodos_pago ORDER BY id_metodo_pago ASC'
    );
    const [estadosPago] = await pool.query(
      'SELECT * FROM estados_pago ORDER BY id_estado_pago ASC'
    );

    return { clientes, citasPendientes, productos, metodosPago, estadosPago };
  },

  async obtenerHistorial() {
    const sql = `
      SELECT v.id_venta, v.fecha, v.hora,
             CONCAT(cl.nombre, ' ', cl.apellidoP) AS cliente,
             COALESCE(pg.monto, 0) AS total_pagado,
             mp.nombre_metodo AS metodo_pago,
             ep.descripcion AS estado_pago,
             (SELECT COUNT(*) FROM detalle_venta_servicio dvs WHERE dvs.id_venta = v.id_venta) AS cant_citas,
             (SELECT COALESCE(SUM(dvp.cantidad), 0) FROM detalle_venta_producto dvp WHERE dvp.id_venta = v.id_venta) AS cant_productos
      FROM ventas v
      INNER JOIN clientes cl ON v.id_cliente = cl.id_cliente
      LEFT JOIN pagos pg ON v.id_venta = pg.id_venta
      LEFT JOIN metodos_pago mp ON pg.id_metodo_pago = mp.id_metodo_pago
      LEFT JOIN estados_pago ep ON pg.id_estado_pago = ep.id_estado_pago
      ORDER BY v.id_venta DESC
    `;
    const [rows] = await pool.query(sql);
    return rows;
  },

  async registrarVenta({ id_cliente, citasIds, itemsProducto, id_metodo_pago, id_estado_pago }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Validar que no se registre una venta nueva directamente como Cancelada
      const [[estadoCheck]] = await connection.query(
        'SELECT descripcion FROM estados_pago WHERE id_estado_pago = ?',
        [id_estado_pago]
      );
      if (!estadoCheck || estadoCheck.descripcion === 'Cancelado') {
        throw new Error('ESTADO_INICIAL_INVALIDO');
      }

      // 1. Insertar cabecera de la venta
      const [resVenta] = await connection.query(
        'INSERT INTO ventas (fecha, hora, id_cliente) VALUES (CURDATE(), CURTIME(), ?)',
        [id_cliente]
      );
      const id_venta = resVenta.insertId;
      let totalVenta = 0;

      // 2. Registrar citas completadas incluidas en el cobro
      for (const id_cita of citasIds) {
        const [[citaRow]] = await connection.query(`
          SELECT c.id_cita, m.id_cliente, COALESCE(SUM(s.precio), 0) AS subtotal_cita
          FROM citas c
          INNER JOIN estados_cita ec ON c.id_estado_cita = ec.id_estado_cita
          INNER JOIN mascotas m ON c.id_mascota = m.id_mascota
          INNER JOIN detalle_cita dc ON c.id_cita = dc.id_cita
          INNER JOIN servicios s ON dc.id_servicio = s.id_servicio
          WHERE c.id_cita = ? AND ec.descripcion = 'Completada'
          GROUP BY c.id_cita, m.id_cliente
        `, [id_cita]);

        if (!citaRow) throw new Error('CITA_INVALIDA');
        if (citaRow.id_cliente !== id_cliente) throw new Error('CITA_OTRO_CLIENTE');

        const precioCobrado = Number(citaRow.subtotal_cita);
        await connection.query(
          'INSERT INTO detalle_venta_servicio (id_venta, id_cita, precio_cobrado) VALUES (?, ?, ?)',
          [id_venta, id_cita, precioCobrado]
        );
        totalVenta += precioCobrado;
      }

      // 3. Registrar productos vendidos y descontar existencias en almacén
      for (const item of itemsProducto) {
        const [[prodRow]] = await connection.query(
          'SELECT id_producto, nombre, precio, existencias FROM productos WHERE id_producto = ? FOR UPDATE',
          [item.id_producto]
        );

        if (!prodRow || prodRow.existencias < item.cantidad) {
          throw new Error(`STOCK_INSUFICIENTE:${prodRow ? prodRow.nombre : item.id_producto}`);
        }

        const precioUnitario = Number(prodRow.precio);
        await connection.query(
          'INSERT INTO detalle_venta_producto (id_venta, id_producto, cantidad, precio_unitario) VALUES (?, ?, ?, ?)',
          [id_venta, item.id_producto, item.cantidad, precioUnitario]
        );

        await connection.query(
          'UPDATE productos SET existencias = existencias - ? WHERE id_producto = ?',
          [item.cantidad, item.id_producto]
        );

        totalVenta += precioUnitario * item.cantidad;
      }

      if (totalVenta <= 0) throw new Error('VENTA_VACIA');

      // 4. Registrar el pago asociado al ticket
      await connection.query(
        'INSERT INTO pagos (id_venta, monto, fecha, id_metodo_pago, id_estado_pago) VALUES (?, ?, CURDATE(), ?, ?)',
        [id_venta, totalVenta.toFixed(2), id_metodo_pago, id_estado_pago]
      );

      await connection.commit();
      return { id_venta, totalVenta };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async cambiarEstadoPago(id_venta, nuevoEstadoDesc) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [[pagoRow]] = await connection.query(`
        SELECT pg.id_pago, ep.descripcion AS estado_actual
        FROM pagos pg
        INNER JOIN estados_pago ep ON pg.id_estado_pago = ep.id_estado_pago
        WHERE pg.id_venta = ?
        FOR UPDATE
      `, [id_venta]);

      if (!pagoRow) throw new Error('PAGO_NO_ENCONTRADO');
      if (pagoRow.estado_actual === 'Cancelado') throw new Error('YA_CANCELADO');

      const [[estadoDestino]] = await connection.query(
        'SELECT id_estado_pago FROM estados_pago WHERE descripcion = ? LIMIT 1',
        [nuevoEstadoDesc]
      );
      if (!estadoDestino) throw new Error('ESTADO_INVALIDO');

      // Si se cancela el ticket, devolver productos al inventario y liberar citas
      if (nuevoEstadoDesc === 'Cancelado') {
        const [productosVendidos] = await connection.query(
          'SELECT id_producto, cantidad FROM detalle_venta_producto WHERE id_venta = ?',
          [id_venta]
        );

        for (const item of productosVendidos) {
          await connection.query(
            'UPDATE productos SET existencias = existencias + ? WHERE id_producto = ?',
            [item.cantidad, item.id_producto]
          );
        }

        await connection.query(
          'DELETE FROM detalle_venta_servicio WHERE id_venta = ?',
          [id_venta]
        );
      }

      await connection.query(
        'UPDATE pagos SET id_estado_pago = ? WHERE id_pago = ?',
        [estadoDestino.id_estado_pago, pagoRow.id_pago]
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
};

module.exports = VentaModel;